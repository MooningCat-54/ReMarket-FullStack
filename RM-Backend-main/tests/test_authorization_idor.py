"""IDOR ve yetkilendirme (RBAC) regresyon testleri: bir kullanıcı başkasının verisine dokunamamalı."""
import models
from tests.conftest import new_product


# ------------------------------------------------------------------ ilanlar

def test_cannot_create_product_for_another_user(register):
    attacker, victim = register(), register()
    r = attacker.post("/api/products", json={
        "user_id": victim.user["id"], "title": "Sahte", "content": "c", "category": "cpu", "start_price": 5,
    })
    assert r.status_code == 422                       # user_id alanı artık kabul edilmez
    pid = new_product(attacker)
    assert attacker.get(f"/api/products/{pid}").json()["user_id"] == attacker.user["id"]


def test_cannot_edit_or_delete_others_product(register):
    owner, other = register(), register()
    pid = new_product(owner)
    assert other.patch(f"/api/products/{pid}", json={"title": "Hacked"}).status_code == 403
    assert other.delete(f"/api/products/{pid}").status_code == 403
    assert owner.get(f"/api/products/{pid}").json()["title"] == "Ryzen 5 5600X"
    assert owner.patch(f"/api/products/{pid}", json={"title": "Yeni baslik"}).status_code == 200


def test_product_update_cannot_change_owner(register):
    owner, other = register(), register()
    pid = new_product(owner)
    assert owner.patch(f"/api/products/{pid}", json={"user_id": other.user["id"]}).status_code == 422


def test_anonymous_cannot_mutate(anon, register):
    pid = new_product(register())
    assert anon.patch(f"/api/products/{pid}", json={"title": "x"}).status_code == 401
    assert anon.delete(f"/api/products/{pid}").status_code == 401
    assert anon.post("/api/products", json={}).status_code == 401


def test_inactive_product_visible_only_to_owner_admin_bidder(register, make_admin, anon):
    owner, bidder, stranger = register(), register(), register()
    admin = make_admin()
    pid = new_product(owner)
    assert bidder.post("/api/bids", json={"product_id": pid, "amount": 1500}).status_code == 201
    assert owner.patch(f"/api/products/{pid}", json={"is_active": False}).status_code == 200

    assert owner.get(f"/api/products/{pid}").status_code == 200
    assert admin.get(f"/api/products/{pid}").status_code == 200
    assert bidder.get(f"/api/products/{pid}").status_code == 200
    assert stranger.get(f"/api/products/{pid}").status_code == 404
    assert anon.get(f"/api/products/{pid}").status_code == 404
    assert all(p["id"] != pid for p in anon.get("/api/products").json())
    assert any(p["id"] == pid for p in owner.get("/api/products/mine").json())


def test_owner_cannot_reactivate_admin_blocked_listing(register, make_admin):
    owner, admin = register(), make_admin()
    pid = new_product(owner)
    assert admin.patch(f"/api/admin/products/{pid}", json={"is_active": False}).status_code == 200
    assert owner.patch(f"/api/products/{pid}", json={"is_active": True}).status_code == 403
    assert admin.patch(f"/api/admin/products/{pid}", json={"is_active": True}).status_code == 200
    assert owner.get(f"/api/products/{pid}").json()["is_active"] is True


# ------------------------------------------------------------------ teklifler

def test_bid_rules_and_accept_authorization(register):
    seller, buyer, other = register(), register(), register()
    pid = new_product(seller, start_price=1000)

    assert seller.post("/api/bids", json={"product_id": pid, "amount": 2000}).status_code == 403   # kendi ilanı
    assert buyer.post("/api/bids", json={"product_id": pid, "amount": 10}).status_code == 422      # başlangıç altı
    assert buyer.post("/api/bids", json={"product_id": pid, "amount": 1200, "user_id": other.user["id"]}).status_code == 422
    r = buyer.post("/api/bids", json={"product_id": pid, "amount": 1200, "message": "gizli not"})
    assert r.status_code == 201
    bid_id = r.json()["bid_id"]
    assert other.post("/api/bids", json={"product_id": pid, "amount": 1100}).status_code == 422    # en yüksek altı

    # Teklif notu yalnızca teklif sahibi + ilan sahibi görür
    assert seller.get(f"/api/bids/{pid}").json()[0]["message"] == "gizli not"
    assert buyer.get(f"/api/bids/{pid}").json()[0]["message"] == "gizli not"
    assert other.get(f"/api/bids/{pid}").json()[0]["message"] is None

    # Kabul: ilan sahibi dışında kimse (teklif sahibi dahil) kabul edemez, body'deki seller_id'ye güvenilmez
    assert buyer.post(f"/api/bids/{bid_id}/accept").status_code == 403
    assert other.post(f"/api/bids/{bid_id}/accept").status_code == 403
    assert buyer.post(f"/api/bids/{bid_id}/accept", json={"seller_id": seller.user["id"]}).status_code in (403, 422)
    assert seller.post(f"/api/bids/{bid_id}/accept").status_code == 200
    assert seller.post(f"/api/bids/{bid_id}/accept").status_code in (400, 409)   # tekrar kabul edilemez
    assert seller.patch(f"/api/products/{pid}", json={"is_active": True}).status_code == 409  # satılan ilan yeniden açılamaz


# ------------------------------------------------------------------ mesajlaşma

def test_conversations_are_private(register):
    alice, bob, eve = register(), register(), register()
    pid = new_product(alice)
    r = bob.post("/api/conversations", json={"recipient_id": alice.user["id"], "product_id": pid})
    assert r.status_code == 201
    cid = r.json()["id"]
    assert bob.post("/api/messages", json={"conversation_id": cid, "content": "merhaba"}).status_code == 201

    assert eve.get(f"/api/conversations/{cid}/messages").status_code == 404
    assert eve.post("/api/messages", json={"conversation_id": cid, "content": "ben de varım"}).status_code == 404
    assert eve.get("/api/conversations").json() == []
    assert len(alice.get(f"/api/conversations/{cid}/messages").json()) == 1
    # sender_id taklit edilemez
    assert bob.post("/api/messages", json={"conversation_id": cid, "sender_id": alice.user["id"], "content": "x"}).status_code == 422
    sent = alice.post("/api/messages", json={"conversation_id": cid, "content": "selam"}).json()
    assert sent["sender_id"] == alice.user["id"]


def test_cannot_start_conversation_with_forged_context(register):
    alice, bob, eve = register(), register(), register()
    pid = new_product(alice)
    # Eve, Bob ile Alice'in ilanı üzerinden sahte bağlamlı konuşma açamaz
    r = eve.post("/api/conversations", json={"recipient_id": bob.user["id"], "product_id": pid})
    assert r.status_code == 403
    assert eve.post("/api/conversations", json={"user_id": bob.user["id"], "recipient_id": alice.user["id"]}).status_code == 422


# ------------------------------------------------------------------ profil / özel veri

def test_public_profile_hides_pii(register, anon):
    victim = register()
    victim.patch(f"/profiles/{victim.user['id']}", json={"phone": "+90 555 111 22 33"})
    public = anon.get(f"/profiles/{victim.user['id']}").json()
    assert "email" not in public and "phone" not in public and "role" not in public
    stranger = register()
    assert "email" not in stranger.get(f"/profiles/{victim.user['id']}").json()
    own = victim.get(f"/profiles/{victim.user['id']}").json()
    assert own["email"] == victim.user["email"] and own["phone"] == "+90 555 111 22 33"


def test_profile_enumeration_endpoint_removed(anon):
    assert anon.get("/profiles").status_code in (404, 405)


def test_cannot_modify_other_profile_or_escalate_role(register):
    victim, attacker = register(), register()
    assert attacker.patch(f"/profiles/{victim.user['id']}", json={"bio": "pwned"}).status_code == 403
    for field in ("role", "is_corporate", "is_active", "email", "password", "token_version"):
        r = attacker.patch(f"/profiles/{attacker.user['id']}", json={field: "admin" if field == "role" else 1})
        assert r.status_code == 422, field
    assert attacker.get("/api/auth/me").json()["user"]["role"] == "user"


def test_private_collections_are_self_only(register):
    alice, bob = register(), register()
    uid = alice.user["id"]
    assert bob.get(f"/profiles/{uid}/favorites").status_code == 403
    assert bob.post(f"/profiles/{uid}/favorites", json={"product_ids": [1]}).status_code == 403
    assert bob.delete(f"/profiles/{uid}/favorites/1").status_code == 403
    assert bob.get(f"/profiles/{uid}/following").status_code == 403
    assert alice.get(f"/profiles/{uid}/favorites").status_code == 200


def test_rating_and_follow_use_session_identity(register):
    seller, rater, other = register(), register(), register()
    sid = seller.user["id"]
    assert rater.post(f"/profiles/{sid}/ratings", json={"rating": 5, "rater_id": other.user["id"]}).status_code == 422
    assert rater.post(f"/profiles/{sid}/ratings", json={"rating": 5}).json()["user_rating"] == 5
    assert seller.post(f"/profiles/{sid}/ratings", json={"rating": 5}).status_code == 422   # kendini puanlayamaz
    # başka kullanıcının verdiği puan ?rater_id ile sorgulanamaz
    assert other.get(f"/profiles/{sid}/ratings?rater_id={rater.user['id']}").json()["user_rating"] is None
    assert rater.post(f"/profiles/{sid}/follow").status_code == 201
    assert other.get(f"/profiles/{sid}/follow?follower_id={rater.user['id']}").json()["following"] is False


def test_purchase_request_isolation(register):
    owner, other = register(), register()
    payload = {"title": "RTX 4070 araniyor", "content": "ihtiyac", "category": "gpu"}
    assert owner.post("/api/purchase-requests", json={**payload, "user_id": other.user["id"]}).status_code == 422
    rid = owner.post("/api/purchase-requests", json=payload).json()["id"]
    assert other.patch(f"/api/purchase-requests/{rid}/status", json={"is_active": False}).status_code == 403
    assert owner.patch(f"/api/purchase-requests/{rid}/status", json={"is_active": False}).status_code == 200
    # pasif talep artık herkese açık listede ve başkasının /mine listesinde yok
    assert all(r["id"] != rid for r in other.get("/api/purchase-requests").json())
    assert all(r["id"] != rid for r in other.get("/api/purchase-requests/mine").json())
    assert any(r["id"] == rid for r in owner.get("/api/purchase-requests/mine").json())


# ------------------------------------------------------------------ admin RBAC

def test_admin_endpoints_require_admin_role(anon, register, make_admin):
    user, admin = register(), make_admin()
    targets = [
        ("GET", "/api/admin/users", None), ("GET", "/api/admin/reports", None), ("GET", "/api/admin/products", None),
        ("PATCH", f"/api/admin/users/{user.user['id']}", {"is_active": False}),
        ("PATCH", "/api/admin/reports/1", {"status": "reviewed"}),
        ("PATCH", "/api/admin/products/1", {"is_active": False}),
    ]
    for method, url, body in targets:
        kwargs = {"json": body} if body is not None else {}
        assert anon.request(method, url, **kwargs).status_code == 401, (method, url)
        assert user.request(method, url, **kwargs).status_code == 403, (method, url)
    assert admin.get("/api/admin/users").status_code == 200
    users = admin.get("/api/admin/users").json()
    assert all("password" not in u for u in users)


def test_admin_cannot_suspend_admins_and_role_cannot_be_self_assigned(make_admin, register):
    admin, other_admin = make_admin(), make_admin()
    assert admin.patch(f"/api/admin/users/{other_admin.user['id']}", json={"is_active": False}).status_code == 403
    assert admin.patch(f"/api/admin/users/{admin.user['id']}", json={"is_active": False}).status_code == 403
    normal = register()
    assert normal.patch(f"/api/admin/users/{normal.user['id']}", json={"is_active": True}).status_code == 403


def test_role_comes_from_db_not_token(register, db):
    client = register()
    assert client.get("/api/admin/users").status_code == 403
    user = db.get(models.Profile, client.user["id"])
    user.role = "admin"
    db.commit()
    assert client.get("/api/admin/users").status_code == 200   # değişiklik token yenilemeden anında geçerli
    user.role = "user"
    db.commit()
    assert client.get("/api/admin/users").status_code == 403   # geri alma da anında
