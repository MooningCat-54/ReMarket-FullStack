"""Merkezi yapılandırma. Tüm hassas değerler ortam değişkenlerinden okunur."""
import logging
import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
logger = logging.getLogger("remarket.config")


def _csv(name: str, default: str) -> list[str]:
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


def _bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


ENVIRONMENT = os.getenv("REMARKET_ENV", "development").lower()
IS_PRODUCTION = ENVIRONMENT == "production"


def _load_secret_key() -> str:
    key = os.getenv("REMARKET_SECRET_KEY")
    if key:
        if len(key) < 32:
            raise RuntimeError("REMARKET_SECRET_KEY en az 32 karakter olmalıdır.")
        return key
    if IS_PRODUCTION:
        raise RuntimeError("Production ortamında REMARKET_SECRET_KEY zorunludur.")
    # Geliştirme kolaylığı: anahtarı gitignore'daki bir dosyada kalıcı tut ki
    # `uvicorn --reload` her yeniden başlatmada herkesi oturumdan düşürmesin.
    key_file = BASE_DIR / ".dev_secret_key"
    if key_file.exists():
        return key_file.read_text().strip()
    key = secrets.token_urlsafe(48)
    key_file.write_text(key)
    try:
        key_file.chmod(0o600)
    except OSError:
        pass
    logger.warning("REMARKET_SECRET_KEY tanımlı değil; geliştirme anahtarı .dev_secret_key dosyasına yazıldı.")
    return key


SECRET_KEY = _load_secret_key()
JWT_ALGORITHM = "HS256"  # sabit; token başlığındaki alg'e asla güvenilmez
JWT_ISSUER = "remarket-api"
JWT_AUDIENCE = "remarket-web"

ACCESS_TOKEN_MINUTES = int(os.getenv("ACCESS_TOKEN_MINUTES", "15"))
REFRESH_TOKEN_DAYS = int(os.getenv("REFRESH_TOKEN_DAYS", "7"))
REFRESH_ABSOLUTE_DAYS = int(os.getenv("REFRESH_ABSOLUTE_DAYS", "30"))
REFRESH_REUSE_GRACE_SECONDS = 10  # çoklu sekme yarışı için tolerans

COOKIE_SECURE = _bool("COOKIE_SECURE", IS_PRODUCTION)
COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "lax").lower()
if COOKIE_SAMESITE not in {"lax", "strict", "none"}:
    raise RuntimeError("COOKIE_SAMESITE lax, strict veya none olmalıdır.")
if COOKIE_SAMESITE == "none" and not COOKIE_SECURE:
    raise RuntimeError("SameSite=None yalnızca Secure çerezlerle kullanılabilir (COOKIE_SECURE=true).")
COOKIE_DOMAIN = os.getenv("COOKIE_DOMAIN") or None

CORS_ORIGINS = _csv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
if any(origin == "*" for origin in CORS_ORIGINS):
    raise RuntimeError("CORS_ORIGINS içinde '*' kullanılamaz (credentials ile birlikte güvensizdir).")

ALLOWED_HOSTS = _csv("ALLOWED_HOSTS", "")
PUBLIC_BASE_URL = os.getenv("PUBLIC_BASE_URL", "http://localhost:8000").rstrip("/")

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'ReMarket.db'}")
UPLOAD_ROOT = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "uploads"))).resolve()
MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_IMAGE_PIXELS = 25_000_000
MAX_IMAGE_SIDE = 2048
MAX_JSON_BODY_BYTES = 256 * 1024

DOCS_ENABLED = _bool("DOCS_ENABLED", not IS_PRODUCTION)

# Frontend src/data/categories.ts ile birebir aynı olmalıdır.
ALLOWED_CATEGORIES = frozenset({
    "cpu", "gpu", "motherboard", "ram", "storage", "psu", "case", "cooling",
    "laptop", "desktop", "monitor", "keyboard", "mouse", "headset", "network",
    "air-fryer", "coffee-machine", "blender", "kettle", "toaster", "vacuum",
    "iron", "hair-care", "phone", "tablet", "camera", "smartwatch",
    "game-console", "printer", "smart-home", "speaker", "other-small-appliance",
})
