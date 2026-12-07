"""Uygulama açılışında çalışan göç ve hazırlık işleri."""
import logging

import config
import models
import security
from database import Base, SessionLocal, engine, upgrade_existing_schema

logger = logging.getLogger("remarket.startup")


def migrate_plaintext_passwords() -> int:
    """Eski sürümden kalan DÜZ METİN şifreleri argon2id ile hash'ler (tek seferlik, idempotent)."""
    migrated = 0
    with SessionLocal() as db:
        for profile in db.query(models.Profile).all():
            if not security.is_password_hash(profile.password):
                profile.password = security.hash_password(profile.password)
                migrated += 1
        if migrated:
            db.commit()
            logger.warning("%s kullanıcının düz metin şifresi hash'e dönüştürüldü.", migrated)
    return migrated


def run_startup_tasks() -> None:
    from routers.catalog import ensure_catalog_seed

    Base.metadata.create_all(bind=engine)
    upgrade_existing_schema()
    config.UPLOAD_ROOT.mkdir(parents=True, exist_ok=True)
    migrate_plaintext_passwords()
    with SessionLocal() as db:
        ensure_catalog_seed(db)
        security.purge_expired_refresh_tokens(db)
        db.commit()
