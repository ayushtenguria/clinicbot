import logging

from twilio.rest import Client

from app.config import settings

logger = logging.getLogger(__name__)


def get_twilio_client() -> Client | None:
    if not settings.TWILIO_ACCOUNT_SID or not settings.TWILIO_AUTH_TOKEN:
        logger.warning("Twilio credentials not configured")
        return None
    return Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)


async def send_whatsapp_message(to: str, body: str) -> str | None:
    """Send a WhatsApp message via Twilio.

    Args:
        to: Recipient phone number in E.164 format (e.g., +919876543210)
        body: Message text content

    Returns:
        Message SID if successful, None otherwise
    """
    client = get_twilio_client()
    if not client:
        logger.warning("Twilio client not available. Message not sent: %s", body[:50])
        return None

    try:
        message = client.messages.create(
            body=body,
            from_=settings.TWILIO_WHATSAPP_NUMBER,  # Already has whatsapp: prefix
            to=f"whatsapp:{to}" if not to.startswith("whatsapp:") else to,
        )
        logger.info("WhatsApp message sent: SID=%s", message.sid)
        return message.sid
    except Exception:
        logger.exception("Failed to send WhatsApp message to %s", to)
        return None
