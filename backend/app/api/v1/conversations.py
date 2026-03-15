import uuid

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.api.deps import CurrentTenant, DbSession
from app.models.conversation import Conversation
from app.schemas.conversation import (
    ConversationDetailResponse,
    ConversationResponse,
    ConversationStatusUpdate,
)
from app.utils.pagination import paginate

router = APIRouter()


@router.get("/", response_model=dict)
async def list_conversations(
    tenant_id: CurrentTenant,
    db: DbSession,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status_filter: str | None = Query(None, alias="status"),
):
    query = select(Conversation).where(Conversation.tenant_id == tenant_id)
    if status_filter:
        query = query.where(Conversation.status == status_filter)
    query = query.order_by(Conversation.updated_at.desc())
    return await paginate(db, query, page, page_size, response_model=ConversationResponse)


@router.get("/{conversation_id}", response_model=ConversationDetailResponse)
async def get_conversation(
    conversation_id: uuid.UUID,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    result = await db.execute(
        select(Conversation)
        .options(selectinload(Conversation.messages), selectinload(Conversation.patient))
        .where(Conversation.id == conversation_id, Conversation.tenant_id == tenant_id)
    )
    conversation = result.scalar_one_or_none()
    if not conversation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")

    return ConversationDetailResponse(
        id=conversation.id,
        tenant_id=conversation.tenant_id,
        patient_id=conversation.patient_id,
        whatsapp_number=conversation.whatsapp_number,
        status=conversation.status,
        summary=conversation.summary,
        created_at=conversation.created_at,
        updated_at=conversation.updated_at,
        messages=conversation.messages,
        patient_name=conversation.patient.name if conversation.patient else None,
    )


@router.patch("/{conversation_id}/status", response_model=ConversationResponse)
async def update_conversation_status(
    conversation_id: uuid.UUID,
    body: ConversationStatusUpdate,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    result = await db.execute(
        select(Conversation).where(
            Conversation.id == conversation_id, Conversation.tenant_id == tenant_id
        )
    )
    conversation = result.scalar_one_or_none()
    if not conversation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")

    conversation.status = body.status
    db.add(conversation)
    await db.flush()
    await db.refresh(conversation)
    return conversation
