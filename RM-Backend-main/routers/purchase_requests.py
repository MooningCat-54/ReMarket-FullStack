from datetime import date, timedelta
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import Field, field_validator
from sqlalchemy.orm import Session

import config
import models
from database import get_db
from deps import get_current_user
from rate_limit import user_rate_limit
from schemas import Body, Money, ShortLine, StrictModel, Title

router = APIRouter(prefix="/api/purchase-requests", tags=["Purchase Requests"])

create_limit = user_rate_limit(20, 60 * 60, "request-create")


class PurchaseRequestCreate(StrictModel):
    # user_id YOK: talep sahibi her zaman oturumdaki kullanıcıdır.
    title: Title = Field(min_length=3)
    content: Body
    category: str
    quantity: int = Field(default=1, ge=1, le=100_000)
    max_budget: Optional[Money] = None
    condition_preference: Literal["any", "new", "used"] = "any"
    delivery_location: Optional[ShortLine] = None
    required_by: Optional[date] = None
    invoice_required: bool = False

    @field_validator("category")
    @classmethod
    def _category(cls, value):
        if value not in config.ALLOWED_CATEGORIES:
            raise ValueError("Geçersiz kategori.")
        return value

    @field_validator("required_by")
    @classmethod
    def _required_by(cls, value):
        if value is not None and value > date.today() + timedelta(days=366 * 3):
            raise ValueError("Teslim tarihi çok ileri bir tarih olamaz.")
        return value


class RequestStatusUpdate(StrictModel):
    is_active: bool


def purchase_request_response(request: models.PurchaseRequest) -> dict:
    return {
        "id": request.id,
        "user_id": request.user_id,
        "title": request.title,
        "content": request.content,
        "category": request.category,
        "quantity": request.quantity,
        "max_budget": request.max_budget,
        "condition_preference": request.condition_preference,
        "delivery_location": request.delivery_location,
        "required_by": request.required_by.isoformat() if request.required_by else None,
        "invoice_required": request.invoice_required,
        "requester_is_corporate": bool(request.owner.is_corporate) if request.owner else False,
        "is_active": request.is_active,
        "start_date": request.start_date.isoformat() if request.start_date else None,
    }


@router.get("")
def get_purchase_requests(db: Session = Depends(get_db)):
    """Herkese açık liste: yalnızca aktif talepler. (Pasif talepler için /mine kullanılır.)"""
    requests = (
        db.query(models.PurchaseRequest)
        .join(models.Profile)
        .filter(
            models.PurchaseRequest.is_active.is_(True),
            models.Profile.is_active.is_(True),
        )
        .order_by(models.PurchaseRequest.id.desc())
        .all()
    )
    return [purchase_request_response(request) for request in requests]


@router.get("/mine")
def get_my_purchase_requests(user: models.Profile = Depends(get_current_user), db: Session = Depends(get_db)):
    requests = (
        db.query(models.PurchaseRequest)
        .filter(models.PurchaseRequest.user_id == user.id)
        .order_by(models.PurchaseRequest.id.desc())
        .all()
    )
    return [purchase_request_response(request) for request in requests]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_purchase_request(
    request_data: PurchaseRequestCreate,
    user: models.Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    create_limit(user.id)
    request = models.PurchaseRequest(
        user_id=user.id,
        title=request_data.title,
        content=request_data.content,
        category=request_data.category,
        quantity=request_data.quantity if user.is_corporate else 1,
        max_budget=request_data.max_budget,
        condition_preference=request_data.condition_preference,
        delivery_location=request_data.delivery_location,
        required_by=request_data.required_by if user.is_corporate else None,
        invoice_required=request_data.invoice_required if user.is_corporate else False,
    )
    db.add(request)
    db.commit()
    db.refresh(request)
    return purchase_request_response(request)


@router.patch("/{request_id}/status")
def update_purchase_request_status(
    request_id: int,
    data: RequestStatusUpdate,
    user: models.Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    request = db.query(models.PurchaseRequest).filter(models.PurchaseRequest.id == request_id).first()
    if not request:
        raise HTTPException(status_code=404, detail="Alım talebi bulunamadı.")
    if request.user_id != user.id:
        raise HTTPException(status_code=403, detail="Bu talep üzerinde işlem yetkin yok.")
    request.is_active = data.is_active
    db.commit()
    db.refresh(request)
    return purchase_request_response(request)
