from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import Field, field_validator
from sqlalchemy.orm import Session

import config
import models
from database import get_db
from deps import get_current_user, get_optional_user, is_admin
from media import normalize_media_input, public_media_url
from models import ProductFavorite
from rate_limit import user_rate_limit
from schemas import Body, Money, PositiveId, StrictModel, Title

router = APIRouter(prefix="/api/products", tags=["Products"])

create_limit = user_rate_limit(30, 60 * 60, "product-create")


def _check_category(value: str) -> str:
    if value not in config.ALLOWED_CATEGORIES:
        raise ValueError("Geçersiz kategori.")
    return value


class ProductCreate(StrictModel):
    # user_id YOK: ilan sahibi her zaman oturumdaki kullanıcıdır.
    title: Title
    content: Body
    category: str
    start_price: Money
    condition: Optional[Literal["new", "used_good", "used_fair"]] = None
    stock_count: int = Field(default=1, ge=1, le=100_000)
    photo_url: Optional[str] = Field(default=None, max_length=300)
    original_model_id: Optional[PositiveId] = None

    @field_validator("category")
    @classmethod
    def _category(cls, value):
        return _check_category(value)


class ProductUpdate(StrictModel):
    title: Optional[Title] = None
    content: Optional[Body] = None
    category: Optional[str] = None
    start_price: Optional[Money] = None
    condition: Optional[Literal["new", "used_good", "used_fair"]] = None
    stock_count: Optional[int] = Field(default=None, ge=1, le=100_000)
    photo_url: Optional[str] = Field(default=None, max_length=300)
    is_active: Optional[bool] = None
    original_model_id: Optional[PositiveId] = None

    @field_validator("category")
    @classmethod
    def _category(cls, value):
        return _check_category(value) if value is not None else value


def product_response(product: models.Product, viewer: models.Profile | None = None) -> dict:
    data = {
        "id": product.id,
        "user_id": product.user_id,
        "title": product.title,
        "content": product.content,
        "category": product.category,
        "start_price": product.start_price,
        "condition": product.condition,
        "stock_count": product.stock_count,
        "photo_url": public_media_url(product.photo_url),
        "original_model_id": product.original_model_id,
        "seller_is_corporate": bool(product.owner.is_corporate) if product.owner else False,
        "is_active": product.is_active,
        "start_date": product.start_date.isoformat() if product.start_date else None,
    }
    if viewer is not None and (viewer.id == product.user_id or is_admin(viewer)):
        data["admin_blocked"] = bool(product.admin_blocked)
    return data


def can_view_product(product: models.Product, viewer: models.Profile | None, db: Session) -> bool:
    """Aktif ilanlar herkese açık; pasif/satılmış ilanı yalnızca sahibi, admin ve teklif verenler görür."""
    owner_active = bool(product.owner and product.owner.is_active)
    if product.is_active and owner_active and not product.admin_blocked:
        return True
    if viewer is None:
        return False
    if viewer.id == product.user_id or is_admin(viewer):
        return True
    if product.admin_blocked:
        return False
    return db.query(models.Bid.id).filter(
        models.Bid.product_id == product.id, models.Bid.user_id == viewer.id,
    ).first() is not None


def get_visible_product(product_id: int, viewer: models.Profile | None, db: Session) -> models.Product:
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    # Yetkisiz kullanıcıya varlık bilgisi sızdırmamak için 403 değil 404 döner
    if not product or not can_view_product(product, viewer, db):
        raise HTTPException(status_code=404, detail="İlan bulunamadı.")
    return product


def _get_owned_product(product_id: int, user: models.Profile, db: Session) -> models.Product:
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="İlan bulunamadı.")
    if product.user_id != user.id:
        raise HTTPException(status_code=403, detail="Bu ilan üzerinde işlem yetkin yok.")
    return product


def _check_model(model_id: int, category: str, db: Session) -> None:
    model = db.query(models.ProductModel).filter(models.ProductModel.id == model_id).first()
    if not model:
        raise HTTPException(status_code=404, detail="Orijinal ürün modeli bulunamadı.")
    if model.category != category:
        raise HTTPException(status_code=422, detail="Orijinal model ilan kategorisiyle uyuşmuyor.")


@router.post("", status_code=status.HTTP_201_CREATED)
def create_product(
    product_data: ProductCreate,
    user: models.Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    create_limit(user.id)
    if product_data.original_model_id:
        _check_model(product_data.original_model_id, product_data.category, db)
    try:
        photo_url = normalize_media_input(product_data.photo_url, "product")
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))

    new_product = models.Product(
        user_id=user.id,
        title=product_data.title,
        content=product_data.content,
        category=product_data.category,
        start_price=product_data.start_price,
        condition=product_data.condition,
        stock_count=product_data.stock_count,
        photo_url=photo_url,
        original_model_id=product_data.original_model_id,
    )
    db.add(new_product)
    db.commit()
    db.refresh(new_product)

    return {
        "message": "Ürün ilanı başarıyla oluşturuldu.",
        "product_id": new_product.id,
        "title": new_product.title,
    }


@router.get("")
def get_products(db: Session = Depends(get_db)):
    products = (
        db.query(models.Product)
        .join(models.Profile, models.Profile.id == models.Product.user_id)
        .filter(
            models.Product.is_active.is_(True),
            models.Product.admin_blocked.is_(False),
            models.Profile.is_active.is_(True),
        )
        .order_by(models.Product.id.desc())
        .all()
    )
    return [product_response(product) for product in products]


# "/mine" mutlaka "/{product_id}" rotasından ÖNCE tanımlanmalı.
@router.get("/mine")
def get_my_products(user: models.Profile = Depends(get_current_user), db: Session = Depends(get_db)):
    products = (
        db.query(models.Product)
        .filter(models.Product.user_id == user.id)
        .order_by(models.Product.id.desc())
        .all()
    )
    return [product_response(product, user) for product in products]


@router.get("/{product_id}")
def get_product(
    product_id: int,
    viewer: models.Profile | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return product_response(get_visible_product(product_id, viewer, db), viewer)


@router.get("/{product_id}/price-history")
def get_price_history(
    product_id: int,
    viewer: models.Profile | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    product = get_visible_product(product_id, viewer, db)
    if not product.original_model_id:
        return {"model": None, "points": []}

    model = db.query(models.ProductModel).filter(models.ProductModel.id == product.original_model_id).first()
    history = (
        db.query(models.PriceHistory)
        .filter(models.PriceHistory.original_model_id == product.original_model_id)
        .order_by(models.PriceHistory.sold_at.asc())
        .all()
    )
    return {
        "model": {
            "id": model.id,
            "brand": model.brand,
            "name": model.name,
            "category": model.category,
        } if model else None,
        "points": [
            {
                "id": item.id,
                "sale_price": item.sale_price,
                "condition": item.condition,
                "sold_at": item.sold_at.isoformat() if item.sold_at else None,
            }
            for item in history
        ],
    }


@router.patch("/{product_id}")
def update_product(
    product_id: int,
    product_data: ProductUpdate,
    user: models.Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = _get_owned_product(product_id, user, db)

    updates = product_data.model_dump(exclude_unset=True)
    required_fields = {"title", "content", "category", "start_price", "stock_count", "is_active"}
    if any(field in updates and updates[field] is None for field in required_fields):
        raise HTTPException(status_code=422, detail="İlan alanları boş bırakılamaz.")

    if updates.get("is_active") is True and not product.is_active:
        if product.admin_blocked:
            raise HTTPException(status_code=403, detail="Bu ilan yönetici tarafından kapatıldı; yeniden açılamaz.")
        has_accepted_bid = db.query(models.Bid.id).filter(
            models.Bid.product_id == product.id, models.Bid.status == "accepted",
        ).first() is not None
        if has_accepted_bid:
            raise HTTPException(status_code=409, detail="Teklifi kabul edilmiş ilan yeniden yayınlanamaz.")

    target_category = updates.get("category", product.category)
    if updates.get("original_model_id") is not None:
        _check_model(updates["original_model_id"], target_category, db)

    if "photo_url" in updates:
        try:
            updates["photo_url"] = normalize_media_input(updates["photo_url"], "product")
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error))

    for field, value in updates.items():
        setattr(product, field, value)

    db.commit()
    db.refresh(product)
    return product_response(product, user)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(
    product_id: int,
    user: models.Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = _get_owned_product(product_id, user, db)
    db.query(ProductFavorite).filter(ProductFavorite.product_id == product_id).delete(synchronize_session=False)
    db.delete(product)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
