"""Güvensiz dosya yükleme, CORS, SQL/LIKE injection ve güvenlik başlığı testleri."""
import io
import subprocess
import sys
from pathlib import Path

from PIL import Image

import config
from tests.conftest import PASSWORD, new_product, png_bytes


def upload(client, kind, data, filename="a.png", content_type="image/png"):
    return client.post(f"/api/uploads/{kind}", files={"file": (filename, data, content_type)})


# ------------------------------------------------------------------ yükleme

def test_upload_requires_authentication(anon):
    assert upload(anon, "product", png_bytes()).status_code == 401


def test_upload_accepts_real_image_and_serves_with_safe_headers(register):
    client = register()
    r = upload(client, "product", png_bytes())
    assert r.status_code == 200, r.text
    url = r.json()["url"]
    assert url.startswith(f"{config.PUBLIC_BASE_URL}/uploads/products/") and url.endswith(".png")
    served = client.http.get(url.replace(config.PUBLIC_BASE_URL, ""))
    assert served.status_code == 200
    assert served.headers["x-content-type-options"] == "nosniff"
    assert "sandbox" in served.headers["content-security-policy"]
    assert served.headers["cross-origin-resource-policy"] == "cross-origin"


def test_upload_rejects_non_images_even_with_spoofed_content_type(register):
    client = register()
    payloads = {
        "php shell": b"<?php system($_GET['c']); ?>",
        "html/xss": b"<html><script>alert(1)</script></html>",
        "svg xss": b'<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>',
        "exe": b"MZ\x90\x00" + b"\x00" * 200,
        "text": b"hello world",
    }
    for name, body in payloads.items():
        for filename in ("shell.php", "x.png", "x.jpg.php"):
            r = upload(client, "product", body, filename=filename, content_type="image/png")
            assert r.status_code in (400, 415), (name, filename, r.status_code)


def test_upload_rejects_disallowed_real_formats(register):
    client = register()
    buf = io.BytesIO()
    Image.new("RGB", (10, 10)).save(buf, "GIF")
    assert upload(client, "product", buf.getvalue(), "a.gif", "image/gif").status_code == 415
    buf = io.BytesIO()
    Image.new("RGB", (10, 10)).save(buf, "BMP")
    assert upload(client, "product", buf.getvalue(), "a.bmp", "image/png").status_code == 415


def test_upload_output_is_reencoded_and_exif_stripped(register):
    client = register()
    image = Image.new("RGB", (40, 40), (10, 200, 10))
    exif = Image.Exif()
    exif[0x010E] = "GIZLI-KONUM-BILGISI"
    exif[0x013B] = "secret-author"
    buf = io.BytesIO()
    image.save(buf, "JPEG", exif=exif)
    raw = buf.getvalue()
    assert b"GIZLI-KONUM-BILGISI" in raw

    r = upload(client, "avatar", raw, "p.jpg", "image/jpeg")
    assert r.status_code == 200
    saved = (config.UPLOAD_ROOT / "avatars" / r.json()["filename"]).read_bytes()
    assert b"GIZLI-KONUM-BILGISI" not in saved and b"secret-author" not in saved
    assert not Image.open(io.BytesIO(saved)).getexif()


def test_upload_polyglot_payload_discarded(register):
    client = register()
    raw = png_bytes() + b"<?php system($_GET['x']); ?>"   # geçerli PNG + sonuna eklenmiş payload
    r = upload(client, "product", raw)
    assert r.status_code == 200
    saved = (config.UPLOAD_ROOT / "products" / r.json()["filename"]).read_bytes()
    assert b"<?php" not in saved


def test_upload_size_limit_and_pixel_bomb(register):
    client = register()
    assert upload(client, "product", b"\x89PNG" + b"0" * (config.MAX_UPLOAD_BYTES + 10)).status_code in (413,)
    buf = io.BytesIO()
    Image.new("1", (6000, 6000)).save(buf, "PNG")           # 36 MP, dosya küçük ama piksel bombası
    assert len(buf.getvalue()) < config.MAX_UPLOAD_BYTES
    assert upload(client, "product", buf.getvalue()).status_code in (400, 413)
    assert upload(client, "product", b"").status_code == 400


def test_upload_kind_validation_and_banner_restricted_to_corporate(register):
    client = register()
    assert upload(client, "../../etc", png_bytes()).status_code in (400, 404)
    assert upload(client, "document", png_bytes()).status_code == 400
    assert upload(client, "banner", png_bytes()).status_code == 403          # bireysel hesap
    assert upload(register(corporate=True), "banner", png_bytes()).status_code == 200


def test_upload_rate_limited(register):
    client = register()
    codes = [upload(client, "product", png_bytes()).status_code for _ in range(22)]
    assert codes.count(200) == 20 and 429 in codes


def test_static_serving_only_serves_known_filename_pattern(anon):
    (config.UPLOAD_ROOT / "products").mkdir(parents=True, exist_ok=True)
    (config.UPLOAD_ROOT / "products" / "evil.html").write_text("<script>alert(1)</script>")
    (config.UPLOAD_ROOT / "products" / "notes.php").write_text("<?php ?>")
    for path in ["/uploads/products/evil.html", "/uploads/products/notes.php", "/uploads/",
                 "/uploads/products/", "/uploads/../main.py", "/uploads/%2e%2e/main.py",
                 "/uploads/products/..%2f..%2fmain.py", "/uploads/products/../../config.py"]:
        assert anon.get(path).status_code == 404, path


def test_media_urls_must_reference_own_uploaded_files(register):
    client = register()
    uid = client.user["id"]
    good = upload(client, "avatar", png_bytes()).json()["url"]
    product_img = upload(client, "product", png_bytes()).json()["url"]

    assert client.patch(f"/profiles/{uid}", json={"avatar_url": good}).status_code == 200
    bad = [
        "https://evil.example/track.png", "javascript:alert(1)", "data:text/html,<script>1</script>",
        "//evil.example/x.png", f"{good}?x=1", "/uploads/avatars/../../config.py",
        "/uploads/avatars/" + "0" * 32 + ".png",          # yüklenmemiş dosya
        product_img,                                       # yanlış klasör (products -> avatar alanı)
        "http://localhost:9999/uploads/avatars/" + "a" * 32 + ".png",   # farklı host
    ]
    for url in bad:
        assert client.patch(f"/profiles/{uid}", json={"avatar_url": url}).status_code == 422, url
    assert client.post("/api/products", json={
        "title": "x1", "content": "c", "category": "cpu", "start_price": 5, "photo_url": "https://evil.example/a.png",
    }).status_code == 422


def test_legacy_external_image_urls_are_not_echoed(register, db):
    import models
    client = register()
    user = db.get(models.Profile, client.user["id"])
    user.avatar_url = "https://evil.example/pixel.gif"
    db.commit()
    assert client.get(f"/profiles/{client.user['id']}").json()["avatar_url"] is None


def test_legacy_absolute_local_urls_are_normalised(register, db):
    import models
    client = register()
    stored = upload(client, "avatar", png_bytes()).json()["filename"]
    user = db.get(models.Profile, client.user["id"])
    user.avatar_url = f"http://localhost:8000/uploads/avatars/{stored}"
    db.commit()
    assert client.get(f"/profiles/{client.user['id']}").json()["avatar_url"] == \
        f"{config.PUBLIC_BASE_URL}/uploads/avatars/{stored}"


# ------------------------------------------------------------------ CORS

EVIL = "https://evil.example"
GOOD = "http://localhost:5173"


def test_cors_allows_only_configured_origin_with_credentials(anon):
    r = anon.http.get("/api/products", headers={"Origin": GOOD})
    assert r.headers["access-control-allow-origin"] == GOOD
    assert r.headers["access-control-allow-credentials"] == "true"
    r = anon.http.get("/api/products", headers={"Origin": EVIL})
    assert "access-control-allow-origin" not in r.headers
    assert anon.http.get("/api/products", headers={"Origin": "null"}).headers.get("access-control-allow-origin") is None


def test_cors_preflight_restrictions(anon):
    def preflight(origin, method="POST", headers="content-type"):
        return anon.http.options("/api/products", headers={
            "Origin": origin, "Access-Control-Request-Method": method, "Access-Control-Request-Headers": headers,
        })

    ok = preflight(GOOD, headers="content-type,x-csrf-token")
    assert ok.status_code == 200 and ok.headers["access-control-allow-origin"] == GOOD
    assert preflight(EVIL).status_code == 400
    assert preflight(GOOD, method="PUT").status_code == 400
    assert preflight(GOOD, headers="authorization,x-evil").status_code == 400
    assert "*" not in ok.headers.get("access-control-allow-origin", "")


def test_credentialed_cross_origin_cookie_request_not_readable_from_evil_origin(register):
    client = register()
    r = client.http.get("/api/auth/me", headers={"Origin": EVIL})
    assert "access-control-allow-origin" not in r.headers


# ------------------------------------------------------------------ SQL / LIKE injection

def test_sql_injection_payloads_do_not_alter_queries(register, anon, db):
    import models
    seller = register()
    new_product(seller, title="Normal ilan")
    before = db.query(models.Profile).count()
    payloads = ["' OR 1=1 --", "'; DROP TABLE profiles; --", "1 UNION SELECT password FROM profiles --",
                '" OR ""="', "%' OR '1'='1", "\\", "\x00"]
    for p in payloads:
        assert anon.get("/api/catalog/models", params={"q": p, "category": p}).status_code in (200, 422)
        assert anon.post("/api/auth/login", csrf=False, json={"email": p, "password": p}).status_code in (401, 422)
        from urllib.parse import quote
        assert anon.get(f"/api/bids/{quote(p, safe='')}").status_code == 422
        assert anon.get(f"/profiles/{quote(p, safe='')}").status_code == 422
    assert db.query(models.Profile).count() == before          # tablo hâlâ yerinde
    assert anon.get("/api/products").status_code == 200


def test_like_wildcards_are_escaped_in_catalog_search(anon):
    everything = anon.get("/api/catalog/models").json()
    assert len(everything) >= 10
    for wildcard in ("%", "_", "%%", "_%", "\\%"):
        result = anon.get("/api/catalog/models", params={"q": wildcard}).json()
        assert result == [], wildcard                          # joker artık "hepsi" anlamına gelmez
    assert any("iPhone" in m["name"] for m in anon.get("/api/catalog/models", params={"q": "iphone"}).json())


def test_catalog_create_requires_auth_and_exact_dedupe(anon, register):
    body = {"name": "RTX 9999", "category": "gpu", "brand": "NVIDIA"}
    assert anon.post("/api/catalog/models", json=body).status_code == 401
    client = register()
    first = client.post("/api/catalog/models", json=body).json()
    # "%" joker ile var olan kaydı yanlışlıkla eşleştirme (eski ilike davranışı) artık yok
    other = client.post("/api/catalog/models", json={**body, "name": "RTX %"}).json()
    assert other["id"] != first["id"]
    assert client.post("/api/catalog/models", json={**body, "name": "rtx 9999"}).json()["id"] == first["id"]
    assert client.post("/api/catalog/models", json={**body, "category": "nope"}).status_code == 422


def test_get_requests_do_not_write(anon, db):
    import models
    before = db.query(models.ProductModel).count()
    anon.get("/api/catalog/models")
    anon.get("/api/catalog/models", params={"q": "x"})
    assert db.query(models.ProductModel).count() == before


# ------------------------------------------------------------------ doğrulama ve başlıklar

def test_input_validation_limits(register):
    client = register()
    base = {"title": "Baslik", "content": "icerik", "category": "cpu", "start_price": 10}
    for patch in [
        {"title": "x" * 161}, {"content": "x" * 5001}, {"category": "weapons"}, {"start_price": -1},
        {"start_price": 0}, {"start_price": 10**12}, {"stock_count": 0}, {"stock_count": 10**9},
        {"condition": "broken"}, {"title": "a\x00b"}, {"title": "a\nb"},
    ]:
        assert client.post("/api/products", json={**base, **patch}).status_code == 422, patch
    r = client.http.post("/api/products", content='{"title":"abc","content":"c","category":"cpu","start_price":NaN}',
                         headers={"Content-Type": "application/json", "X-CSRF-Token": client.csrf})
    assert r.status_code == 422


def test_oversized_json_body_rejected(register):
    client = register()
    r = client.post("/api/products", json={"title": "abc", "content": "x" * (config.MAX_JSON_BODY_BYTES + 10),
                                           "category": "cpu", "start_price": 5})
    assert r.status_code == 413


def test_security_headers_present(anon):
    r = anon.get("/api/products")
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"
    assert r.headers["referrer-policy"] == "no-referrer"
    assert r.headers["cache-control"] == "no-store"
    assert "default-src 'none'" in r.headers["content-security-policy"]


def test_unhandled_errors_do_not_leak_internals(anon):
    r = anon.get("/api/products/999999")
    assert r.status_code == 404
    assert "Traceback" not in r.text and "sqlalchemy" not in r.text.lower()


def _run(code: str, **env):
    import os
    base = {**os.environ, **env}
    return subprocess.run([sys.executable, "-c", code], capture_output=True, text=True,
                          cwd=Path(__file__).resolve().parent.parent, env=base)


def test_production_config_hardening(tmp_path):
    common = dict(DATABASE_URL=f"sqlite:///{tmp_path/'p.db'}", UPLOAD_DIR=str(tmp_path / "up"))
    # SECRET_KEY zorunlu
    r = _run("import config", REMARKET_ENV="production", REMARKET_SECRET_KEY="", **common)
    assert r.returncode != 0 and "REMARKET_SECRET_KEY" in r.stderr
    # Zayıf anahtar reddedilir
    r = _run("import config", REMARKET_ENV="production", REMARKET_SECRET_KEY="short", **common)
    assert r.returncode != 0
    # CORS joker reddedilir
    r = _run("import config", REMARKET_SECRET_KEY="x" * 40, CORS_ORIGINS="*", **common)
    assert r.returncode != 0 and "CORS_ORIGINS" in r.stderr
    # Production: docs kapalı, Secure çerez, HSTS
    code = ("import main, config;"
            "print(main.app.docs_url, main.app.openapi_url, config.COOKIE_SECURE)")
    r = _run(code, REMARKET_ENV="production", REMARKET_SECRET_KEY="x" * 40, **common)
    assert r.returncode == 0, r.stderr
    assert r.stdout.strip().endswith("None None True")
    # SameSite=None yalnızca Secure ile
    r = _run("import config", REMARKET_SECRET_KEY="x" * 40, COOKIE_SAMESITE="none", COOKIE_SECURE="false", **common)
    assert r.returncode != 0


def test_validation_errors_do_not_echo_input(register, anon):
    r = anon.post("/api/auth/register", csrf=False, json={
        "name": "X1", "email": "a@example.com", "password": "TopSecret-Pass1-but-no-consent-field", "bogus": "z"})
    assert r.status_code == 422
    assert "TopSecret" not in r.text
