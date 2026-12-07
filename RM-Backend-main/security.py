"""Kimlik doğrulama çekirdeği: şifre hash'leme, JWT, refresh token rotasyonu, çerezler."""
import hashlib
import logging
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import Request, Response
from sqlalchemy.orm import Session

import config
import models

logger = logging.getLogger("remarket.security")

ACCESS_COOKIE = "rm_access"
REFRESH_COOKIE = "rm_refresh"
REFRESH_COOKIE_PATH = "/api/auth"


def utcnow() -> datetime:
    # DB'de naive UTC saklanıyor (models.py: datetime.utcnow ile uyumlu)
    return datetime.now(timezone.utc).replace(tzinfo=None)


# --------------------------------------------------------------------------- şifre

_hasher = PasswordHasher()  # argon2id, güncel varsayılan maliyet parametreleri
# Kullanıcı yokken de aynı maliyette doğrulama yapıp zamanlama farkıyla hesap keşfini engeller.
DUMMY_HASH = _hasher.hash("remarket-dummy-password-for-timing")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def is_password_hash(value: str) -> bool:
    return value.startswith("$argon2")


def verify_password(stored_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(stored_hash, password)
    except (VerifyMismatchError, InvalidHashError, VerificationError):
        return False


def password_needs_rehash(stored_hash: str) -> bool:
    try:
        return _hasher.check_needs_rehash(stored_hash)
    except InvalidHashError:
        return True


# --------------------------------------------------------------------------- access JWT

def new_csrf_token() -> str:
    return secrets.token_urlsafe(32)


def create_access_token(user: models.Profile, csrf_token: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "tv": user.token_version,  # token_version uyuşmazsa token geçersiz
        "csrf": csrf_token,        # state-changing isteklerde X-CSRF-Token ile eşleşmeli
        "type": "access",
        "iss": config.JWT_ISSUER,
        "aud": config.JWT_AUDIENCE,
        "iat": now,
        "exp": now + timedelta(minutes=config.ACCESS_TOKEN_MINUTES),
        "jti": secrets.token_hex(8),
    }
    # NOT: rol token'a konmaz; yetki her istekte DB'den okunur.
    return jwt.encode(payload, config.SECRET_KEY, algorithm=config.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict | None:
    try:
        payload = jwt.decode(
            token,
            config.SECRET_KEY,
            algorithms=[config.JWT_ALGORITHM],  # "none"/algoritma karıştırma saldırılarını engeller
            audience=config.JWT_AUDIENCE,
            issuer=config.JWT_ISSUER,
            options={"require": ["exp", "iat", "sub", "aud", "iss"]},
        )
    except jwt.PyJWTError:
        return None
    if payload.get("type") != "access" or not isinstance(payload.get("csrf"), str):
        return None
    if not str(payload.get("sub", "")).isdigit():
        return None
    return payload


# --------------------------------------------------------------------------- refresh token

def hash_refresh_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


def create_refresh_token(
    db: Session,
    user: models.Profile,
    request: Request,
    family_id: str | None = None,
    family_created_at: datetime | None = None,
) -> str:
    now = utcnow()
    family_created_at = family_created_at or now
    raw = secrets.token_urlsafe(48)
    expires = min(
        now + timedelta(days=config.REFRESH_TOKEN_DAYS),
        family_created_at + timedelta(days=config.REFRESH_ABSOLUTE_DAYS),
    )
    db.add(models.RefreshToken(
        user_id=user.id,
        token_hash=hash_refresh_token(raw),
        family_id=family_id or secrets.token_hex(16),
        family_created_at=family_created_at,
        created_at=now,
        expires_at=expires,
        user_agent=(request.headers.get("user-agent") or "")[:255] or None,
        ip_address=client_ip(request),
    ))
    return raw


def revoke_family(db: Session, family_id: str) -> None:
    db.query(models.RefreshToken).filter(
        models.RefreshToken.family_id == family_id,
        models.RefreshToken.revoked_at.is_(None),
    ).update({"revoked_at": utcnow()}, synchronize_session=False)


def revoke_all_user_sessions(db: Session, user: models.Profile) -> None:
    """Tüm cihazlardan çıkış: access token'ları (token_version) ve refresh token'ları düşürür."""
    user.token_version = (user.token_version or 0) + 1
    db.query(models.RefreshToken).filter(
        models.RefreshToken.user_id == user.id,
        models.RefreshToken.revoked_at.is_(None),
    ).update({"revoked_at": utcnow()}, synchronize_session=False)


def purge_expired_refresh_tokens(db: Session) -> None:
    cutoff = utcnow() - timedelta(days=1)
    db.query(models.RefreshToken).filter(models.RefreshToken.expires_at < cutoff).delete(synchronize_session=False)


# --------------------------------------------------------------------------- çerezler

def set_auth_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    common = dict(
        httponly=True,  # JavaScript (ve dolayısıyla XSS) token'a erişemez
        secure=config.COOKIE_SECURE,
        samesite=config.COOKIE_SAMESITE,
        domain=config.COOKIE_DOMAIN,
    )
    response.set_cookie(
        ACCESS_COOKIE, access_token,
        max_age=config.ACCESS_TOKEN_MINUTES * 60, path="/", **common,
    )
    response.set_cookie(
        REFRESH_COOKIE, refresh_token,
        max_age=config.REFRESH_TOKEN_DAYS * 86400, path=REFRESH_COOKIE_PATH, **common,
    )


def clear_auth_cookies(response: Response) -> None:
    common = dict(
        httponly=True, secure=config.COOKIE_SECURE,
        samesite=config.COOKIE_SAMESITE, domain=config.COOKIE_DOMAIN,
    )
    response.delete_cookie(ACCESS_COOKIE, path="/", **common)
    response.delete_cookie(REFRESH_COOKIE, path=REFRESH_COOKIE_PATH, **common)


def issue_session(
    db: Session,
    user: models.Profile,
    request: Request,
    response: Response,
    family_id: str | None = None,
    family_created_at: datetime | None = None,
) -> str:
    """Yeni access+refresh çifti üretir, çerezlere yazar ve CSRF token'ı döner."""
    csrf = new_csrf_token()
    refresh = create_refresh_token(db, user, request, family_id, family_created_at)
    set_auth_cookies(response, create_access_token(user, csrf), refresh)
    return csrf


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"
