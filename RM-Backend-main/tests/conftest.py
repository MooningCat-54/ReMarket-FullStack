import os
import shutil
import sys
import tempfile
from pathlib import Path

# Ortam değişkenleri, uygulama modülleri import edilmeden ÖNCE ayarlanmalıdır.
_TMP = Path(tempfile.mkdtemp(prefix="remarket-tests-"))
os.environ["DATABASE_URL"] = f"sqlite:///{_TMP / 'test.db'}"
os.environ["UPLOAD_DIR"] = str(_TMP / "uploads")
os.environ["REMARKET_ENV"] = "development"
os.environ["REMARKET_SECRET_KEY"] = "test-secret-key-test-secret-key-test-secret-key"
os.environ["CORS_ORIGINS"] = "http://localhost:5173"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
import models  # noqa: E402
from database import SessionLocal  # noqa: E402
from rate_limit import reset_all_limiters  # noqa: E402

PASSWORD = "Sup3rSecret99"


class Client:
    """CSRF başlığını ve XHR başlığını otomatik ekleyen, kullanıcı başına çerez kavanozlu istemci."""

    def __init__(self):
        self.http = TestClient(main.app, base_url="http://testserver")
        self.csrf: str | None = None
        self.user: dict | None = None

    def _headers(self, extra=None, csrf=True):
        headers = {"X-Requested-With": "XMLHttpRequest"}
        if csrf and self.csrf:
            headers["X-CSRF-Token"] = self.csrf
        headers.update(extra or {})
        return headers

    def request(self, method, url, csrf=True, headers=None, **kwargs):
        return self.http.request(method, url, headers=self._headers(headers, csrf), **kwargs)

    def get(self, url, **kw): return self.request("GET", url, **kw)
    def post(self, url, **kw): return self.request("POST", url, **kw)
    def patch(self, url, **kw): return self.request("PATCH", url, **kw)
    def delete(self, url, **kw): return self.request("DELETE", url, **kw)

    def login(self, email, password=PASSWORD):
        response = self.post("/api/auth/login", json={"email": email, "password": password}, csrf=False)
        if response.status_code == 200:
            self.csrf = response.json()["csrf_token"]
            self.user = response.json()["user"]
        return response


@pytest.fixture(autouse=True)
def _reset_limiters():
    reset_all_limiters()
    yield
    reset_all_limiters()


@pytest.fixture(scope="session", autouse=True)
def _cleanup_tmp():
    yield
    shutil.rmtree(_TMP, ignore_errors=True)


@pytest.fixture
def anon():
    return Client()


@pytest.fixture
def register(anon):
    counter = {"n": 0}

    def _register(name=None, email=None, corporate=False, password=PASSWORD):
        counter["n"] += 1
        suffix = f"{os.urandom(3).hex()}{counter['n']}"
        name = name or f"user{suffix}"
        email = email or f"{name.lower().replace(' ', '')}@example.com"
        response = anon.post("/api/auth/register", csrf=False, json={
            "name": name, "email": email, "password": password,
            "is_corporate": corporate, "privacy_notice_acknowledged": True,
        })
        assert response.status_code == 201, response.text
        client = Client()
        login = client.login(email, password)
        assert login.status_code == 200, login.text
        return client

    return _register


@pytest.fixture
def make_admin(register):
    def _make():
        client = register()
        with SessionLocal() as db:
            user = db.get(models.Profile, client.user["id"])
            user.role = "admin"
            db.commit()
        return client

    return _make


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session


def png_bytes(size=(20, 20), color=(200, 30, 30)):
    import io
    from PIL import Image
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, "PNG")
    return buf.getvalue()


def new_product(client, **overrides):
    payload = {
        "title": "Ryzen 5 5600X", "content": "Temiz kullanılmış", "category": "cpu",
        "start_price": 1000, "stock_count": 1,
    }
    payload.update(overrides)
    response = client.post("/api/products", json=payload)
    assert response.status_code == 201, response.text
    return response.json()["product_id"]
