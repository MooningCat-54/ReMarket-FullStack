from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from database import get_db
from deps import get_current_user, get_optional_user, is_admin
from media import public_media_url
from rate_limit import user_rate_limit
from routers.products import get_visible_product
from schemas import BidMessage, Money, PositiveId, StrictModel

router = APIRouter(prefix="/api/bids", tags=["Bids"])

bid_limit = user_rate_limit(30, 10 * 60, "bid-create")


class CreateBidRequest(StrictModel):
    # user_id YOK: teklif sahibi her zaman oturumdaki kullanıcıdır.
    product_id: PositiveId
    amount: Money
    message: Optional[BidMessage] = None


def bid_response(bid: models.Bid, viewer: models.Profile | None, product: models.Product) -> dict:
    # Teklif notu özeldir: yalnızca teklif sahibi, ilan sahibi ve admin görür.
    can_see_message = viewer is not None and (
        viewer.id in (bid.user_id, product.user_id) or is_admin(viewer)
    )
    return {
        "id": bid.id,
        "product_id": bid.product_id,
        "user_id": bid.user_id,
        "amount": bid.amount,
        "message": bid.message if can_see_message else None,
        "created_at": bid.created_at.isoformat() if bid.created_at else None,
        "status": bid.status,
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
        "original_model_id": product.original_model_id,
        "seller_is_corporate": bool(product.owner.is_corporate) if product.owner else False,
        "is_active": product.is_active,
        "start_date": product.start_date.isoformat() if product.start_date else None,
    }


#mezata teklif vermek için
@router.post("", status_code=status.HTTP_201_CREATED)
def create_bid(
    bid_data: CreateBidRequest,
    user: models.Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = get_visible_product(bid_data.product_id, user, db)
    if not product.is_active or product.admin_blocked:
        raise HTTPException(status_code=400, detail="Bu ilan artık tekliflere kapalı.")
    if product.user_id == user.id:
        raise HTTPException(status_code=403, detail="Kendi ilanına teklif veremezsin.")
    if product.owner and product.owner.is_corporate:
        raise HTTPException(status_code=400, detail="Kurumsal ilanlarda teklif verilemez.")
    bid_limit(user.id)

    highest = db.query(func.max(models.Bid.amount)).filter(models.Bid.product_id == product.id).scalar()
    if bid_data.amount < product.start_price:
        raise HTTPException(status_code=422, detail="Teklif başlangıç fiyatının altında olamaz.")
    if highest is not None and bid_data.amount <= highest:
        raise HTTPException(status_code=422, detail="Teklifin mevcut en yüksek tekliften büyük olmalı.")

    new_bid = models.Bid(
        user_id=user.id,
        product_id=product.id,
        amount=bid_data.amount,
        message=bid_data.message,
        status="pending",
    )
    db.add(new_bid)
    db.commit()
    db.refresh(new_bid)

    return {
        "message": "Teklif başarıyla oluşturuldu.",
        "bid_id": new_bid.id,
        "amount": new_bid.amount,
    }


#mezata vereilen teklifleri almak için
@router.get("/{product_id}")
def get_bids_by_product(
    product_id: int,
    viewer: models.Profile | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    product = get_visible_product(product_id, viewer, db)
    bids = (
        db.query(models.Bid)
        .filter(models.Bid.product_id == product.id)
        .order_by(models.Bid.created_at.desc())
        .all()
    )
    return [bid_response(bid, viewer, product) for bid in bids]


#bid kabul etmek: yalnızca ilan sahibi
@router.post("/{bid_id}/accept")
def accept_bid(
    bid_id: int,
    user: models.Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bid = db.query(models.Bid).filter(models.Bid.id == bid_id).first()
    if not bid:
        raise HTTPException(status_code=404, detail="Teklif bulunamadı.")

    product = db.query(models.Product).filter(models.Product.id == bid.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="İlan bulunamadı.")
    # Sahiplik DB'deki ilandan doğrulanır; istemcinin gönderdiği bir seller_id'ye güvenilmez.
    if product.user_id != user.id:
        raise HTTPException(status_code=403, detail="Bu teklifi kabul etme yetkin yok.")
    if not product.is_active or product.admin_blocked:
        raise HTTPException(status_code=400, detail="Bu ilan için teklif kabul edilemiyor.")
    if bid.status != "pending":
        raise HTTPException(status_code=409, detail="Bu teklif zaten sonuçlandırılmış.")

    bids = db.query(models.Bid).filter(models.Bid.product_id == product.id).all()
    for product_bid in bids:
        product_bid.status = "accepted" if product_bid.id == bid.id else "not_selected"

    product.is_active = False
    if product.original_model_id:
        db.add(models.PriceHistory(
            original_model_id=product.original_model_id,
            product_id=product.id,
            sale_price=bid.amount,
            condition=None,
        ))
    db.commit()
    db.refresh(bid)
    db.refresh(product)
    return {
        "accepted_bid": bid_response(bid, user, product),
        "product": product_response(product),
    }
