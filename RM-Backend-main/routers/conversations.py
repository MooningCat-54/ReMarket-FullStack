from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

import models
from database import get_db
from deps import get_current_user
from rate_limit import user_rate_limit
from schemas import ChatMessage, PositiveId, StrictModel

router = APIRouter(prefix="/api", tags=["Conversations"])

start_limit = user_rate_limit(30, 60 * 60, "conversation-start")
message_limit = user_rate_limit(60, 60, "message-send")


class ConversationCreate(StrictModel):
    # user_id YOK: konuşmayı başlatan her zaman oturumdaki kullanıcıdır.
    recipient_id: PositiveId
    product_id: Optional[PositiveId] = None
    request_id: Optional[PositiveId] = None


class MessageCreate(StrictModel):
    # sender_id YOK: gönderen her zaman oturumdaki kullanıcıdır.
    conversation_id: PositiveId
    content: ChatMessage


def _is_participant(conversation: models.Conversation, user: models.Profile) -> bool:
    return user.id in (conversation.user_id, conversation.recipient_id)


def _get_participant_conversation(conversation_id: int, user: models.Profile, db: Session) -> models.Conversation:
    conversation = db.query(models.Conversation).filter(models.Conversation.id == conversation_id).first()
    # Katılımcı olmayana konuşmanın varlığı bile sızdırılmaz (404).
    if not conversation or not _is_participant(conversation, user):
        raise HTTPException(status_code=404, detail="Konuşma bulunamadı.")
    return conversation


def conversation_response(conversation: models.Conversation, user_id: int, db: Session) -> dict:
    other_user_id = (
        conversation.recipient_id if conversation.user_id == user_id else conversation.user_id
    )
    other_user = db.query(models.Profile).filter(models.Profile.id == other_user_id).first()
    product = (
        db.query(models.Product).filter(models.Product.id == conversation.product_id).first()
        if conversation.product_id is not None else None
    )
    purchase_request = (
        db.query(models.PurchaseRequest).filter(models.PurchaseRequest.id == conversation.request_id).first()
        if conversation.request_id is not None else None
    )
    last_message = (
        db.query(models.Message)
        .filter(models.Message.conversation_id == conversation.id)
        .order_by(models.Message.created_at.desc(), models.Message.id.desc())
        .first()
    )
    if other_user is None:
        raise HTTPException(status_code=404, detail="Konuşmadaki kullanıcı bulunamadı.")

    return {
        "id": conversation.id,
        "product_id": conversation.product_id,
        "product_title": product.title if product else None,
        "request_id": conversation.request_id,
        "request_title": purchase_request.title if purchase_request else None,
        "other_user_id": other_user.id,
        "other_user_name": other_user.full_name,
        "last_message": last_message.content if last_message else None,
        "updated_at": conversation.updated_at.isoformat(),
        "unread_count": 0,
    }


def message_response(message: models.Message) -> dict:
    return {
        "id": message.id,
        "conversation_id": message.conversation_id,
        "sender_id": message.sender_id,
        "content": message.content,
        "created_at": message.created_at.isoformat() if message.created_at else None,
    }


@router.get("/conversations")
def get_conversations(user: models.Profile = Depends(get_current_user), db: Session = Depends(get_db)):
    conversations = (
        db.query(models.Conversation)
        .filter(or_(
            models.Conversation.user_id == user.id,
            models.Conversation.recipient_id == user.id,
        ))
        .order_by(models.Conversation.updated_at.desc())
        .all()
    )
    return [conversation_response(conversation, user.id, db) for conversation in conversations]


@router.post("/conversations", status_code=status.HTTP_201_CREATED)
def start_conversation(
    data: ConversationCreate,
    user: models.Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if user.id == data.recipient_id:
        raise HTTPException(status_code=400, detail="Kullanıcı kendi kendine konuşma başlatamaz.")

    recipient = db.query(models.Profile).filter(
        models.Profile.id == data.recipient_id, models.Profile.is_active.is_(True),
    ).first()
    if not recipient:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")
    if data.product_id is not None and data.request_id is not None:
        raise HTTPException(status_code=422, detail="Bir konuşma yalnızca bir ilan türüne bağlanabilir.")

    # Bağlam (ilan/talep) sahteciliği engeli: taraflardan biri ilanın/talebin sahibi olmalı.
    if data.product_id is not None:
        product = db.query(models.Product).filter(models.Product.id == data.product_id).first()
        if not product:
            raise HTTPException(status_code=404, detail="İlan bulunamadı.")
        if product.user_id not in (user.id, recipient.id):
            raise HTTPException(status_code=403, detail="Bu ilan üzerinden bu kullanıcıyla konuşamazsın.")
    if data.request_id is not None:
        purchase_request = db.query(models.PurchaseRequest).filter(
            models.PurchaseRequest.id == data.request_id
        ).first()
        if not purchase_request:
            raise HTTPException(status_code=404, detail="Alım talebi bulunamadı.")
        if purchase_request.user_id not in (user.id, recipient.id):
            raise HTTPException(status_code=403, detail="Bu talep üzerinden bu kullanıcıyla konuşamazsın.")

    existing = (
        db.query(models.Conversation)
        .filter(
            or_(
                and_(models.Conversation.user_id == user.id, models.Conversation.recipient_id == recipient.id),
                and_(models.Conversation.user_id == recipient.id, models.Conversation.recipient_id == user.id),
            ),
            models.Conversation.product_id.is_(data.product_id),
            models.Conversation.request_id.is_(data.request_id),
        )
        .first()
    )
    if existing:
        conversation = existing
    else:
        start_limit(user.id)
        conversation = models.Conversation(
            user_id=user.id,
            recipient_id=recipient.id,
            product_id=data.product_id,
            request_id=data.request_id,
        )
        db.add(conversation)
        db.commit()
        db.refresh(conversation)

    return conversation_response(conversation, user.id, db)


@router.get("/conversations/{conversation_id}/messages")
def get_messages(
    conversation_id: int,
    user: models.Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversation = _get_participant_conversation(conversation_id, user, db)
    messages = (
        db.query(models.Message)
        .filter(models.Message.conversation_id == conversation.id)
        .order_by(models.Message.created_at.asc(), models.Message.id.asc())
        .all()
    )
    return [message_response(message) for message in messages]


@router.post("/messages", status_code=status.HTTP_201_CREATED)
def send_message(
    data: MessageCreate,
    user: models.Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversation = _get_participant_conversation(data.conversation_id, user, db)
    receiver_id = conversation.recipient_id if user.id == conversation.user_id else conversation.user_id

    receiver = db.query(models.Profile).filter(
        models.Profile.id == receiver_id, models.Profile.is_active.is_(True),
    ).first()
    if not receiver:
        raise HTTPException(status_code=409, detail="Bu kullanıcıya şu an mesaj gönderilemiyor.")
    message_limit(user.id)

    message = models.Message(
        conversation_id=conversation.id,
        sender_id=user.id,
        receiver_id=receiver_id,
        content=data.content,
    )
    conversation.updated_at = datetime.utcnow()
    db.add(message)
    db.commit()
    db.refresh(message)
    return message_response(message)
