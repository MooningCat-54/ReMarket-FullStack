import logging
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import security
from database import get_db
from deps import require_admin
from media import public_media_url
from schemas import StrictModel

logger = logging.getLogger("remarket.audit")

# Router düzeyinde zorunlu kimlik + admin rolü: bu dosyadaki HİÇBİR uç nokta anonim/normal kullanıcıya açık değildir.
router = APIRouter(prefix="/api/admin", tags=["Admin"], dependencies=[Depends(require_admin)])


class UserStatusUpdate(StrictModel):
    is_active: bool


class ReportStatusUpdate(StrictModel):
    status: Literal["pending", "reviewed", "dismissed"]


class ProductStatusUpdate(StrictModel):
    is_active: bool


def admin_user_response(user: models.Profile) -> dict:
    return {
        "id": user.id,
        "username": user.username,
        "full_name": user.full_name,
        "email": user.email,
        "is_corporate": user.is_corporate,
        "is_active": user.is_active,
        "role": user.role,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


def report_response(report: models.Report) -> dict:
    return {
        "id": report.id,
        "reporter_id": report.reporter_id,
        "target_type": report.target_type,
        "target_id": report.target_id,
        "reason": report.reason,
        "status": report.status,
        "created_at": report.created_at.isoformat() if report.created_at else None,
    }


def product_response(product: models.Product) -> dict:
    return {
        "id": product.id,
        "user_id": product.user_id,
        "title": product.title,
        "content": product.content,
        "category": product.category,
        "start_price": product.start_price,
        "stock_count": product.stock_count,
        "photo_url": public_media_url(product.photo_url),
        "is_active": product.is_active,
        "admin_blocked": bool(product.admin_blocked),
        "start_date": product.start_date.isoformat() if product.start_date else None,
    }


#id ye göre profilleri sıralama
@router.get("/users")
def get_admin_users(db: Session = Depends(get_db)):
    users = db.query(models.Profile).order_by(models.Profile.id.asc()).all()
    return [admin_user_response(user) for user in users]


@router.patch("/users/{user_id}")
def update_admin_user(
    user_id: int,
    data: UserStatusUpdate,
    admin: models.Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(models.Profile).filter(models.Profile.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")
    if user.role == "admin":
        # Kendini kilitleme veya başka bir yöneticiyi askıya alma (yetki yükseltme/ele geçirme) engellenir.
        raise HTTPException(status_code=403, detail="Yönetici hesaplarının durumu değiştirilemez.")

    user.is_active = data.is_active
    if not data.is_active:
        security.revoke_all_user_sessions(db, user)  # askıya alınan kullanıcı anında oturumdan düşer
    db.commit()
    db.refresh(user)
    logger.info("admin=%s kullanıcı=%s is_active=%s", admin.id, user.id, data.is_active)
    return admin_user_response(user)


@router.get("/reports")
def get_admin_reports(db: Session = Depends(get_db)):
    reports = db.query(models.Report).order_by(models.Report.created_at.desc()).all()
    return [report_response(report) for report in reports]


@router.patch("/reports/{report_id}")
def update_admin_report(
    report_id: int,
    data: ReportStatusUpdate,
    admin: models.Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    report = db.query(models.Report).filter(models.Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Rapor bulunamadı.")

    report.status = data.status
    db.commit()
    db.refresh(report)
    logger.info("admin=%s rapor=%s status=%s", admin.id, report.id, data.status)
    return report_response(report)


@router.get("/products")
def get_admin_products(db: Session = Depends(get_db)):
    """Moderasyon için pasif/engelli ilanlar dahil tüm ilanlar."""
    products = db.query(models.Product).order_by(models.Product.id.desc()).all()
    return [product_response(product) for product in products]


@router.patch("/products/{product_id}")
def update_admin_product(
    product_id: int,
    data: ProductStatusUpdate,
    admin: models.Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="İlan bulunamadı.")

    product.is_active = data.is_active
    # Admin kapatırsa satıcı tekrar açamaz; admin açarsa engel kalkar.
    product.admin_blocked = not data.is_active
    db.commit()
    db.refresh(product)
    logger.info("admin=%s ilan=%s is_active=%s", admin.id, product.id, data.is_active)
    return product_response(product)
