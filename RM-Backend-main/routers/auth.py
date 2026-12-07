import logging
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import EmailStr, Field, field_validator, model_validator
from sqlalchemy import func, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import config
import models
import security
from database import get_db
from deps import get_current_user, require_xhr
from rate_limit import LoginThrottle, rate_limit
from schemas import DisplayName, StrictModel, validate_password_strength

logger = logging.getLogger("remarket.security")
router = APIRouter(prefix="/api/auth", tags=["Auth"])
legacy_router = APIRouter(prefix="/api", tags=["Auth"])

login_throttle = LoginThrottle(max_failures=5, window_seconds=15 * 60)
login_ip_limit = rate_limit(30, 5 * 60, "login-ip")
register_limit = rate_limit(10, 60 * 60, "register")
refresh_limit = rate_limit(60, 5 * 60, "refresh")
password_limit = rate_limit(10, 15 * 60, "password-change")


class UserRegister(StrictModel):
    name: DisplayName
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    is_corporate: bool = False
    privacy_notice_acknowledged: bool
    marketing_consent: bool = False

    @field_validator("email")
    @classmethod
    def _lower_email(cls, value: str) -> str:
        return value.lower()

    @model_validator(mode="after")
    def _check_password(self):
        validate_password_strength(self.password, email=self.email, name=self.name)
        return self


class UserLogin(StrictModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class PasswordChange(StrictModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)

    @model_validator(mode="after")
    def _check_new(self):
        validate_password_strength(self.new_password)
        if self.new_password == self.current_password:
            raise ValueError("Yeni şifre mevcut şifreyle aynı olamaz.")
        return self


class PasswordResetRequest(StrictModel):
    email: str = Field(max_length=254)


def private_profile(user: models.Profile) -> dict:
    """Oturum sahibine dönen profil. Şifre hash'i / token_version ASLA dönmez."""
    from media import public_media_url
    return {
        "id": user.id,
        "username": user.username,
        "full_name": user.full_name,
        "email": user.email,
        "phone": user.phone,
        "avatar_url": public_media_url(user.avatar_url),
        "banner_url": public_media_url(user.banner_url),
        "bio": user.bio,
        "store_address": user.store_address,
        "is_corporate": bool(user.is_corporate),
        "role": user.role,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


@router.post("/register", status_code=status.HTTP_201_CREATED, dependencies=[Depends(register_limit)])
def register_user(user_data: UserRegister, db: Session = Depends(get_db)):
    if not user_data.privacy_notice_acknowledged:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Kayıt bilgilendirmesini onaylamalısın.",
        )

    existing = db.query(models.Profile.id).filter(
        (func.lower(models.Profile.email) == user_data.email)
        | (func.lower(models.Profile.username) == user_data.name.lower())
    ).first()
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="E-posta veya kullanıcı adı zaten kullanımda.")

    new_user = models.Profile(
        username=user_data.name,
        full_name=user_data.name,
        email=user_data.email,
        is_corporate=user_data.is_corporate,
        password=security.hash_password(user_data.password),
        role="user",  # rol asla istemciden alınmaz
    )
    try:
        db.add(new_user)
        db.flush()
        db.add(models.RegistrationConsent(
            user_id=new_user.id,
            consent_type="privacy_notice_acknowledged",
            document_version="registration-notice-draft-1",
        ))
        if user_data.marketing_consent:
            db.add(models.RegistrationConsent(
                user_id=new_user.id,
                consent_type="marketing_email",
                document_version="marketing-consent-1",
            ))
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, detail="E-posta veya kullanıcı adı zaten kullanımda.")

    return {"message": "Kayıt başarılı!"}


@router.post("/login", dependencies=[Depends(require_xhr), Depends(login_ip_limit)])
def login_user(
    credentials: UserLogin,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    ip = security.client_ip(request)
    email = credentials.email.strip().lower()
    login_throttle.check(ip, email)

    user = db.query(models.Profile).filter(func.lower(models.Profile.email) == email).first()
    # Kullanıcı yoksa da aynı maliyette hash doğrulaması yap (zamanlama ile hesap keşfini engeller)
    password_ok = security.verify_password(user.password if user else security.DUMMY_HASH, credentials.password)

    if not user or not password_ok:
        login_throttle.record_failure(ip, email)
        logger.warning("Başarısız giriş ip=%s email=%s", ip, email)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="E-posta veya şifre hatalı!")
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail="Hesabın askıya alınmış. Destek ile iletişime geç.")

    if security.password_needs_rehash(user.password):
        user.password = security.hash_password(credentials.password)

    login_throttle.reset(ip, email)
    csrf = security.issue_session(db, user, request, response)
    db.commit()
    return {"user": private_profile(user), "csrf_token": csrf}


@router.get("/me")
def read_current_user(request: Request, user: models.Profile = Depends(get_current_user)):
    """Sayfa yenilenince oturumu ve CSRF token'ını geri yükler (token JS'ten okunamaz)."""
    return {"user": private_profile(user), "csrf_token": request.state.csrf}


@router.post("/refresh", dependencies=[Depends(require_xhr), Depends(refresh_limit)])
def refresh_session(request: Request, response: Response, db: Session = Depends(get_db)):
    raw = request.cookies.get(security.REFRESH_COOKIE)
    if not raw:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Oturum süresi doldu.")

    token = db.query(models.RefreshToken).filter(
        models.RefreshToken.token_hash == security.hash_refresh_token(raw)
    ).first()
    if not token:
        security.clear_auth_cookies(response)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Oturum süresi doldu.")

    now = security.utcnow()

    if token.revoked_at is not None:
        # Çoklu sekme yarışında kardeş sekme token'ı az önce döndürmüş olabilir:
        # kısa tolerans içinde aileyi öldürme, çerezlere de dokunma (yenisi tarayıcıda).
        rotated = token.rotated_at
        if rotated and now - rotated <= timedelta(seconds=config.REFRESH_REUSE_GRACE_SECONDS):
            raise HTTPException(
                status.HTTP_401_UNAUTHORIZED, detail="Oturum yenileniyor.",
                headers={"X-Error-Code": "refresh_rotated"},
            )
        # Aksi halde çalıntı token yeniden kullanımı: tüm aileyi iptal et.
        security.revoke_family(db, token.family_id)
        db.commit()
        logger.warning("Refresh token yeniden kullanımı tespit edildi user=%s family=%s", token.user_id, token.family_id)
        security.clear_auth_cookies(response)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Oturum süresi doldu.")

    user = db.get(models.Profile, token.user_id)
    if token.expires_at <= now or not user or not user.is_active:
        security.revoke_family(db, token.family_id)
        db.commit()
        security.clear_auth_cookies(response)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Oturum süresi doldu.")

    # Atomik rotasyon: yalnızca tek istek token'ı "kullanılmamış" durumdan çıkarabilir.
    claimed = db.execute(
        update(models.RefreshToken)
        .where(models.RefreshToken.id == token.id, models.RefreshToken.revoked_at.is_(None))
        .values(revoked_at=now, rotated_at=now)
    ).rowcount
    if claimed != 1:
        db.rollback()
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, detail="Oturum yenileniyor.",
            headers={"X-Error-Code": "refresh_rotated"},
        )

    csrf = security.issue_session(
        db, user, request, response,
        family_id=token.family_id, family_created_at=token.family_created_at,
    )
    db.commit()
    return {"user": private_profile(user), "csrf_token": csrf}


@router.post("/logout", dependencies=[Depends(require_xhr)])
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    raw = request.cookies.get(security.REFRESH_COOKIE)
    if raw:
        token = db.query(models.RefreshToken).filter(
            models.RefreshToken.token_hash == security.hash_refresh_token(raw)
        ).first()
        if token:
            security.revoke_family(db, token.family_id)
            db.commit()
    security.clear_auth_cookies(response)
    return {"message": "Çıkış yapıldı."}


@router.post("/logout-all")
def logout_all(
    response: Response,
    user: models.Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    security.revoke_all_user_sessions(db, user)
    db.commit()
    security.clear_auth_cookies(response)
    return {"message": "Tüm cihazlardan çıkış yapıldı."}


@router.post("/change-password", dependencies=[Depends(password_limit)])
def change_password(
    data: PasswordChange,
    request: Request,
    response: Response,
    user: models.Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not security.verify_password(user.password, data.current_password):
        logger.warning("Şifre değiştirmede yanlış mevcut şifre user=%s", user.id)
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="Mevcut şifre hatalı.")

    user.password = security.hash_password(data.new_password)
    # Diğer tüm cihazların oturumunu düşür, bu cihaz için yeni oturum aç.
    security.revoke_all_user_sessions(db, user)
    csrf = security.issue_session(db, user, request, response)
    db.commit()
    return {"user": private_profile(user), "csrf_token": csrf}


#şuan olmayan ve çalışmayan api
@legacy_router.post("/password-reset", dependencies=[Depends(register_limit)])
def request_password_reset(_: PasswordResetRequest):
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="Şifre sıfırlama henüz kullanılamıyor.",
    )
