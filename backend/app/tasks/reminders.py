import logging
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.appointment import Appointment
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.integrations.twilio_client import send_whatsapp_message

logger = logging.getLogger(__name__)


async def send_appointment_reminders(db: AsyncSession) -> int:
    """Send reminders for appointments happening tomorrow.

    Returns the number of reminders sent.
    """
    tomorrow = date.today() + timedelta(days=1)

    # Find appointments for tomorrow that haven't been reminded
    result = await db.execute(
        select(Appointment, Patient, Doctor)
        .join(Patient, Appointment.patient_id == Patient.id)
        .join(Doctor, Appointment.doctor_id == Doctor.id)
        .where(
            Appointment.appointment_date == tomorrow,
            Appointment.status.in_(["scheduled", "confirmed"]),
        )
    )

    rows = result.all()
    sent_count = 0

    for appointment, patient, doctor in rows:
        if not patient.phone_number:
            continue

        message = (
            f"Reminder: You have an appointment tomorrow!\n\n"
            f"Doctor: Dr. {doctor.name}\n"
            f"Date: {tomorrow.strftime('%B %d, %Y')}\n"
            f"Time: {appointment.start_time.strftime('%I:%M %p')}\n\n"
            f"Please arrive 10 minutes early. "
            f"Reply 'cancel' to cancel your appointment."
        )

        sid = await send_whatsapp_message(patient.phone_number, message)
        if sid:
            sent_count += 1
            logger.info("Reminder sent to %s for appointment %s", patient.phone_number, appointment.id)

    logger.info("Sent %d appointment reminders for %s", sent_count, tomorrow)
    return sent_count
