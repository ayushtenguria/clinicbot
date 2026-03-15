import logging

from twilio.request_validator import RequestValidator

from app.config import settings

logger = logging.getLogger(__name__)


def validate_twilio_signature(url: str, params: dict, signature: str) -> bool:
    """Validate that the request genuinely came from Twilio."""
    if not settings.TWILIO_AUTH_TOKEN:
        logger.warning("Twilio auth token not configured; skipping signature validation")
        return True

    validator = RequestValidator(settings.TWILIO_AUTH_TOKEN)
    return validator.validate(url, params, signature)


def parse_webhook(form_data: dict) -> dict | None:
    """Parse Twilio WhatsApp webhook payload into a normalized dict.

    Args:
        form_data: The form data from the Twilio webhook POST request

    Returns:
        Normalized message dict or None if parsing fails
    """
    try:
        body = form_data.get("Body", "")
        from_number = form_data.get("From", "")
        to_number = form_data.get("To", "")
        message_sid = form_data.get("MessageSid", "")

        # Strip the "whatsapp:" prefix
        if from_number.startswith("whatsapp:"):
            from_number = from_number[len("whatsapp:"):]
        if to_number.startswith("whatsapp:"):
            to_number = to_number[len("whatsapp:"):]

        if not from_number or not body:
            logger.warning("Missing required fields in webhook payload")
            return None

        return {
            "from": from_number,
            "to": to_number,
            "body": body.strip(),
            "message_sid": message_sid,
            "num_media": int(form_data.get("NumMedia", 0)),
            "profile_name": form_data.get("ProfileName", ""),
        }
    except Exception:
        logger.exception("Failed to parse Twilio webhook data")
        return None
