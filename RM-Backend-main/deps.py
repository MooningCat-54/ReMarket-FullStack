"""Kimlik doğrulama / yetkilendirme bağımlılıkları (FastAPI Depends)."""
import hmac
import logging

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

import models
import security
from database import get_db

logger = logging.getLogger("remarket.security")

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
ADMIN_ROLE = "admin"


def _unauthorized(detail: str = "Oturum açmanız gerekiyor.") -> HTTPException:
    return HTTPException(status.HTTP_401_UNAUTHORIZED, detail=detail)


def _load_user(request: Request, db: Session) -> models.Profile | None:
    token = request.cookies.get(security.ACCESS_COOKIE)
    if not token:
        return None
    payload = security.decode_access_token(token)
    if not payload:
        return None
    user = db.get(models.Profile, int(payload["sub"]))
    # Hesap kapatıldıysa / şifre değiştiyse / "her yerden çık" yapıldıysa token anında ölür.
    if not user or not user.is_active or user.token_version != payload.get("tv"):
        return None
    request.state.csrf = payload["csrf"]
    return user


def get_current_user(request: Request, db: Session = Depends(get_db)) -> models.Profile:
    user = _load_user(request, db)
    if user is None:
        raise _unauthorized()

    if request.method not in SAFE_METHODS:
        header = request.headers.get("x-csrf-token", "")
        if not header or not hmac.compare_digest(header, request.state.csrf):
            logger.warning("CSRF doğrulaması başarısız user=%s path=%s", user.id, request.url.path)
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                detail="Güvenlik doğrulaması başarısız. Sayfayı yenileyip tekrar dene.",
                headers={"X-Error-Code": "csrf_invalid"},
            )
    return user


def get_optional_user(request: Request, db: Session = Depends(get_db)) -> models.Profile | None:
    """Herkese açık uç noktalarda (okuma) isteğe bağlı kimlik. Geçersiz token = anonim."""
    return _load_user(request, db)


def require_admin(user: models.Profile = Depends(get_current_user)) -> models.Profile:
    if user.role != ADMIN_ROLE:
        logger.warning("Yetkisiz admin erişimi denemesi user=%s", user.id)
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail="Bu işlem için yetkin yok.")
    return user


def is_admin(user: models.Profile | None) -> bool:
    return bool(user and user.role == ADMIN_ROLE)


def ensure_self(user: models.Profile, user_id: int) -> None:
    """Yol parametresindeki kullanıcı, oturum sahibi değilse reddeder (IDOR koruması)."""
    if user.id != user_id:
        logger.warning("IDOR denemesi user=%s hedef=%s", user.id, user_id)
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail="Bu kaynağa erişim yetkin yok.")


def require_xhr(request: Request) -> None:
    """Çerezle çalışan kimliksiz uç noktalar (login/refresh/logout) için CSRF savunması.

    Özel başlık, tarayıcıda cross-origin isteği CORS preflight'a zorlar; izin verilmeyen
    origin'lerden gelen form/img tabanlı istekler bu başlığı ekleyemez.
    """
    if request.headers.get("x-requested-with") != "XMLHttpRequest":
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail="Geçersiz istek.")
