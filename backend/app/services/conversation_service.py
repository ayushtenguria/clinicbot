import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.conversation import Conversation
from app.models.message import Message
from app.utils.pagination import paginate


async def get_or_create_conversation(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    patient_id: uuid.UUID,
    whatsapp_number: str,
) -> Conversation:
    # Find an active conversation for this patient
    result = await db.execute(
        select(Conversation).where(
            Conversation.tenant_id == tenant_id,
            Conversation.patient_id == patient_id,
            Conversation.status == "active",
        ).order_by(Conversation.created_at.desc()).limit(1)
    )
    conversation = result.scalar_one_or_none()

    if conversation:
        return conversation

    conversation = Conversation(
        tenant_id=tenant_id,
        patient_id=patient_id,
        whatsapp_number=whatsapp_number,
        status="active",
    )
    db.add(conversation)
    await db.flush()
    await db.refresh(conversation)
    return conversation


async def add_message(
    db: AsyncSession,
    conversation_id: uuid.UUID,
    role: str,
    content: str,
    message_type: str = "text",
    whatsapp_message_id: str | None = None,
    tool_calls: dict | None = None,
) -> Message:
    message = Message(
        conversation_id=conversation_id,
        role=role,
        content=content,
        message_type=message_type,
        whatsapp_message_id=whatsapp_message_id,
        tool_calls=tool_calls,
    )
    db.add(message)
    await db.flush()
    await db.refresh(message)
    return message


async def get_conversations(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    page: int = 1,
    page_size: int = 20,
    status_filter: str | None = None,
) -> dict:
    query = select(Conversation).where(Conversation.tenant_id == tenant_id)
    if status_filter:
        query = query.where(Conversation.status == status_filter)
    query = query.order_by(Conversation.updated_at.desc())
    return await paginate(db, query, page, page_size)
