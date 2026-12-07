"""Kimlik doğrulama, token yönetimi ve oturum güvenliği testleri."""
from datetime import timedelta

import jwt

import config
import models
import security
from database import SessionLocal
from tests.conftest import PASSWORD, Client


def test_register_hashes_password_and_never_returns_secrets(anon, db):
    r = anon.post("/api/auth/register", csrf=False, json={
        "name": "Ayse", "email": "Ayse@Example.com", "password": PASSWORD,
        "privacy_notice_acknowledged": True,
    })
    assert r.status_code == 201
    assert "password" not in r.text
    row = db.query(models.Profile).filter_by(email="ayse@example.com").one()  # e-posta küçük harfe normalize
    assert row.password.startswith("$argon2id$")
    assert row.password != PASSWORD
    assert row.role == "user"


def test_register_cannot_set_role_or_extra_fields(anon):
    r = anon.post("/api/auth/register", csrf=False, json={
        "name": "Mallory", "email": "m@example.com", "password": PASSWORD,
        "privacy_notice_acknowledged": True, "role": "admin", "is_admin": True,
    })
    assert r.status_code == 422


def test_weak_passwords_rejected(anon):
    for pw in ["short1", "onlyletters", "12345678", "password1"]:
        r = anon.post("/api/auth/register", csrf=False, json={
            "name": "Weak", "email": "w@example.com", "password": pw, "privacy_notice_acknowledged": True,
        })
        assert r.status_code == 422, pw


def test_login_sets_httponly_cookies_and_no_token_in_body(register):
    client = register()
    r = Client().login(client.user["email"])
    body = r.json()
    assert set(body) == {"user", "csrf_token"}
    assert "access" not in r.text.lower() or "csrf" in r.text.lower()
    cookies = r.headers.get_list("set-cookie")
    access = next(c for c in cookies if c.startswith("rm_access="))
    refresh = next(c for c in cookies if c.startswith("rm_refresh="))
    for cookie in (access, refresh):
        assert "HttpOnly" in cookie
        assert "samesite=lax" in cookie.lower()
    assert "Path=/api/auth" in refresh  # refresh token yalnızca auth uç noktalarına gönderilir
    assert "password" not in r.text


def test_login_generic_error_and_sqli_payloads(register, anon):
    user = register()
    for email, pw in [
        (user.user["email"], "wrong-password1"),
        ("nobody@example.com", PASSWORD),
        ("' OR '1'='1", "' OR '1'='1"),
        ("admin@example.com' --", "x"),
    ]:
        r = anon.post("/api/auth/login", csrf=False, json={"email": email, "password": pw})
        assert r.status_code == 401, (email, r.text)
        assert r.json()["detail"] == "E-posta veya şifre hatalı!"


def test_login_brute_force_lockout(register, anon):
    user = register()
    for _ in range(5):
        assert anon.post("/api/auth/login", csrf=False,
                         json={"email": user.user["email"], "password": "bad-password-1"}).status_code == 401
    r = anon.post("/api/auth/login", csrf=False, json={"email": user.user["email"], "password": PASSWORD})
    assert r.status_code == 429
    assert "retry-after" in r.headers


def test_login_requires_xhr_header(register):
    user = register()
    import main
    from fastapi.testclient import TestClient
    raw = TestClient(main.app)
    r = raw.post("/api/auth/login", json={"email": user.user["email"], "password": PASSWORD})
    assert r.status_code == 403


def test_suspended_user_cannot_login(register, make_admin, anon):
    victim = register()
    admin = make_admin()
    assert admin.patch(f"/api/admin/users/{victim.user['id']}", json={"is_active": False}).status_code == 200
    r = Client().login(victim.user["email"])
    assert r.status_code == 403
    # askıya alınınca mevcut oturum da anında düşer
    assert victim.get("/api/auth/me").status_code == 401


def test_me_requires_auth_and_restores_csrf(register, anon):
    assert anon.get("/api/auth/me").status_code == 401
    client = register()
    r = client.get("/api/auth/me")
    assert r.status_code == 200
    assert r.json()["csrf_token"] == client.csrf


def test_csrf_enforced_on_mutations(register):
    client = register()
    payload = {"title": "x" * 5, "content": "c", "category": "cpu", "start_price": 10}
    assert client.post("/api/products", json=payload, csrf=False).status_code == 403
    assert client.post("/api/products", json=payload, headers={"X-CSRF-Token": "wrong"}).status_code == 403
    assert client.post("/api/products", json=payload).status_code == 201


def test_forged_and_malformed_tokens_rejected(register, anon):
    victim = register()
    uid = victim.user["id"]
    base = {"sub": str(uid), "tv": 0, "csrf": "c", "type": "access", "iss": config.JWT_ISSUER,
            "aud": config.JWT_AUDIENCE, "exp": 9999999999, "iat": 1}
    candidates = [
        jwt.encode(base, "attacker-key-attacker-key-attacker-key", algorithm="HS256"),   # yanlış anahtar
        jwt.encode(base, key="", algorithm="none"),                                        # alg=none
        jwt.encode({**base, "exp": 1}, config.SECRET_KEY, algorithm="HS256"),            # süresi dolmuş
        jwt.encode({**base, "aud": "other"}, config.SECRET_KEY, algorithm="HS256"),       # yanlış audience
        jwt.encode({**base, "type": "refresh"}, config.SECRET_KEY, algorithm="HS256"),    # yanlış tür
        jwt.encode({**base, "sub": "1 OR 1=1"}, config.SECRET_KEY, algorithm="HS256"),
        "not.a.jwt", "",
    ]
    for token in candidates:
        c = Client()
        c.http.cookies.set("rm_access", token)
        assert c.get("/api/auth/me").status_code == 401, token[:30]


def test_valid_signature_but_stale_token_version_rejected(register):
    client = register()
    with SessionLocal() as db:
        user = db.get(models.Profile, client.user["id"])
        user.token_version += 1
        db.commit()
    assert client.get("/api/auth/me").status_code == 401


def test_refresh_rotates_and_detects_reuse(register):
    client = register()
    old_refresh = client.http.cookies.get("rm_refresh", path="/api/auth")
    assert old_refresh

    r = client.post("/api/auth/refresh", csrf=False)
    assert r.status_code == 200
    client.csrf = r.json()["csrf_token"]
    new_refresh = client.http.cookies.get("rm_refresh", path="/api/auth")
    assert new_refresh and new_refresh != old_refresh
    assert client.get("/api/auth/me").status_code == 200

    # Tolerans süresi İÇİNDE eski token: aileyi öldürmez (çoklu sekme yarışı)
    attacker = Client()
    attacker.http.cookies.set("rm_refresh", old_refresh, path="/api/auth")
    r = attacker.post("/api/auth/refresh", csrf=False)
    assert r.status_code == 401 and r.headers.get("x-error-code") == "refresh_rotated"
    assert client.post("/api/auth/refresh", csrf=False).status_code == 200  # meşru kullanıcı etkilenmedi

    # Tolerans süresi GEÇTİKTEN sonra eski token = çalıntı: tüm aile iptal
    with SessionLocal() as db:
        row = db.query(models.RefreshToken).filter_by(token_hash=security.hash_refresh_token(old_refresh)).one()
        row.rotated_at = security.utcnow() - timedelta(minutes=5)
        db.commit()
    r = attacker.post("/api/auth/refresh", csrf=False)
    assert r.status_code == 401
    # Aile iptal edildiği için meşru kullanıcının güncel refresh token'ı da artık çalışmaz
    assert client.post("/api/auth/refresh", csrf=False).status_code == 401


def test_refresh_token_stored_hashed_only(register, db):
    client = register()
    raw = client.http.cookies.get("rm_refresh", path="/api/auth")
    stored = [row.token_hash for row in db.query(models.RefreshToken).all()]
    assert raw not in stored
    assert security.hash_refresh_token(raw) in stored


def test_logout_revokes_refresh_token(register):
    client = register()
    stolen = client.http.cookies.get("rm_refresh", path="/api/auth")
    assert client.post("/api/auth/logout", csrf=False).status_code == 200
    thief = Client()
    thief.http.cookies.set("rm_refresh", stolen, path="/api/auth")
    assert thief.post("/api/auth/refresh", csrf=False).status_code == 401


def test_logout_all_and_password_change_kill_other_sessions(register):
    first = register()
    second = Client()
    assert second.login(first.user["email"]).status_code == 200

    r = first.post("/api/auth/change-password", json={"current_password": PASSWORD, "new_password": "N3wPassw0rd!"})
    assert r.status_code == 200
    first.csrf = r.json()["csrf_token"]
    assert first.get("/api/auth/me").status_code == 200          # değiştiren cihaz oturumda kalır
    assert second.get("/api/auth/me").status_code == 401         # diğer cihazın access token'ı ölür
    assert second.post("/api/auth/refresh", csrf=False).status_code == 401  # refresh token'ı da ölür

    assert Client().login(first.user["email"], PASSWORD).status_code == 401
    assert Client().login(first.user["email"], "N3wPassw0rd!").status_code == 200

    third = Client()
    third.login(first.user["email"], "N3wPassw0rd!")
    assert third.post("/api/auth/logout-all").status_code == 200
    assert first.get("/api/auth/me").status_code == 401


def test_change_password_requires_correct_current_password(register):
    client = register()
    r = client.post("/api/auth/change-password", json={"current_password": "Wrong-pass1", "new_password": "N3wPassw0rd!"})
    assert r.status_code == 400


def test_legacy_plaintext_passwords_are_migrated(db):
    from startup import migrate_plaintext_passwords
    db.add(models.Profile(username="legacy", full_name="legacy", email="legacy@example.com", password="eskiSifre123"))
    db.commit()
    assert migrate_plaintext_passwords() >= 1
    db.expire_all()
    row = db.query(models.Profile).filter_by(email="legacy@example.com").one()
    assert row.password.startswith("$argon2")
    assert Client().login("legacy@example.com", "eskiSifre123").status_code == 200
