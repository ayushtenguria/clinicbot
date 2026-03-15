import logging

from fastapi import APIRouter, BackgroundTasks, Request, Response, status

from app.api.deps import DbSession
from app.database import async_session_factory
from app.integrations.twilio_webhook import parse_webhook

logger = logging.getLogger(__name__)

router = APIRouter()


async def process_whatsapp_message(message_data: dict) -> None:
    """Background task to process incoming WhatsApp message."""
    async with async_session_factory() as db:
        try:
            from app.agents.whatsapp_agent import WhatsAppAgent
            agent = WhatsAppAgent(db)
            await agent.handle_incoming_message(message_data)
            await db.commit()
        except Exception:
            await db.rollback()
            logger.exception("Error processing WhatsApp message")


@router.post("/twilio/whatsapp", status_code=status.HTTP_200_OK)
async def twilio_whatsapp_webhook(request: Request, background_tasks: BackgroundTasks):
    """Receive incoming WhatsApp messages via Twilio webhook."""
    form_data = await request.form()
    message_data = parse_webhook(dict(form_data))

    if not message_data:
        return Response(status_code=status.HTTP_400_BAD_REQUEST)

    # Process in background so we return TwiML quickly
    background_tasks.add_task(process_whatsapp_message, message_data)

    # Return empty TwiML response immediately
    return Response(
        content='<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
        media_type="application/xml",
    )


@router.post("/twilio/status", status_code=status.HTTP_200_OK)
async def twilio_status_callback(request: Request):
    """Handle Twilio message delivery status callbacks."""
    form_data = await request.form()
    logger.info("Twilio status: SID=%s Status=%s", form_data.get("MessageSid"), form_data.get("MessageStatus"))
    return Response(status_code=status.HTTP_200_OK)


@router.post("/reminders/send", status_code=status.HTTP_200_OK)
async def trigger_reminders(db: DbSession):
    """Trigger sending of appointment reminders for tomorrow."""
    from app.tasks.reminders import send_appointment_reminders
    count = await send_appointment_reminders(db)
    return {"reminders_sent": count}
