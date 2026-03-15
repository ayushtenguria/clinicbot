import logging
import re
import uuid
from datetime import date, datetime, time, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.gemini_client import generate_response, generate_with_function_result
from app.agents.prompts import build_system_prompt
from app.agents.tools import APPOINTMENT_TOOLS
from app.integrations.twilio_client import send_whatsapp_message
from app.models.appointment import Appointment
from app.models.conversation import Conversation
from app.models.doctor import Doctor
from app.models.message import Message
from app.models.tenant import Tenant
from app.schemas.appointment import AppointmentCreate
from app.services.appointment_service import (
    cancel_appointment,
    create_appointment,
    get_available_slots,
)
from app.services.conversation_service import add_message, get_or_create_conversation
from app.services.credit_service import deduct_credit
from app.services.patient_service import get_or_create_patient

logger = logging.getLogger(__name__)

OUT_OF_CREDITS_MSG = (
    "Your clinic has run out of conversation credits. "
    "Please top up your credits to continue using the AI receptionist. "
    "Contact your clinic administrator for assistance."
)

MAX_HISTORY = 20


def parse_flexible_date(date_str: str) -> date | None:
    """Parse various date formats into a date object.

    Handles: YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, 'tomorrow', 'day after tomorrow',
    '17 March', 'March 17', '17 march 2026', etc.
    """
    if not date_str:
        return None

    text = date_str.strip().lower()
    today = date.today()

    # Relative dates
    if text in ("today", "aaj"):
        return today
    if text in ("tomorrow", "kal", "tmrw", "tom", "tmr"):
        return today + timedelta(days=1)
    if text in ("day after tomorrow", "parso", "parsoo"):
        return today + timedelta(days=2)

    # "next monday", "next tuesday", etc.
    day_names = {"monday": 0, "tuesday": 1, "wednesday": 2, "thursday": 3,
                 "friday": 4, "saturday": 5, "sunday": 6}
    next_match = re.match(r"next\s+(\w+)", text)
    if next_match:
        day = day_names.get(next_match.group(1))
        if day is not None:
            days_ahead = (day - today.weekday()) % 7
            if days_ahead == 0:
                days_ahead = 7
            return today + timedelta(days=days_ahead)

    # Try standard ISO format first: YYYY-MM-DD
    try:
        return date.fromisoformat(date_str.strip())
    except (ValueError, TypeError):
        pass

    # Try DD-MM-YYYY or DD/MM/YYYY
    for fmt in ("%d-%m-%Y", "%d/%m/%Y", "%m/%d/%Y"):
        try:
            return datetime.strptime(date_str.strip(), fmt).date()
        except (ValueError, TypeError):
            pass

    # Try natural formats: "17 March", "March 17", "17 March 2026", etc.
    month_names = {
        "january": 1, "february": 2, "march": 3, "april": 4, "may": 5, "june": 6,
        "july": 7, "august": 8, "september": 9, "october": 10, "november": 11, "december": 12,
        "jan": 1, "feb": 2, "mar": 3, "apr": 4, "jun": 6,
        "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
    }

    # "17 march" or "17 march 2026"
    m = re.match(r"(\d{1,2})\s+(\w+)(?:\s+(\d{4}))?", text)
    if m:
        day_num = int(m.group(1))
        month = month_names.get(m.group(2))
        year = int(m.group(3)) if m.group(3) else today.year
        if month and 1 <= day_num <= 31:
            try:
                result = date(year, month, day_num)
                if result < today and not m.group(3):
                    result = date(year + 1, month, day_num)
                return result
            except ValueError:
                pass

    # "march 17" or "march 17, 2026"
    m = re.match(r"(\w+)\s+(\d{1,2})(?:,?\s+(\d{4}))?", text)
    if m:
        month = month_names.get(m.group(1))
        day_num = int(m.group(2))
        year = int(m.group(3)) if m.group(3) else today.year
        if month and 1 <= day_num <= 31:
            try:
                result = date(year, month, day_num)
                if result < today and not m.group(3):
                    result = date(year + 1, month, day_num)
                return result
            except ValueError:
                pass

    return None


def parse_flexible_time(time_str: str) -> time | None:
    """Parse various time formats."""
    if not time_str:
        return None

    text = time_str.strip()

    # HH:MM (24hr)
    try:
        return time.fromisoformat(text)
    except (ValueError, TypeError):
        pass

    # "10:00 AM", "2:30 PM", etc.
    for fmt in ("%I:%M %p", "%I:%M%p", "%I %p", "%I%p"):
        try:
            return datetime.strptime(text.upper(), fmt).time()
        except (ValueError, TypeError):
            pass

    # Just a number like "10" or "2"
    m = re.match(r"^(\d{1,2})$", text)
    if m:
        hour = int(m.group(1))
        if 0 <= hour <= 23:
            return time(hour, 0)

    return None


class WhatsAppAgent:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def handle_incoming_message(self, message_data: dict) -> str | None:
        from_number = message_data.get("from", "")
        body = message_data.get("body", "")
        to_number = message_data.get("to", "")
        profile_name = message_data.get("profile_name", "")

        if not from_number or not body:
            return None

        tenant = await self._resolve_tenant(to_number)
        if not tenant:
            logger.warning("No tenant found for WhatsApp number: %s", to_number)
            return None

        patient_name = profile_name if profile_name else "WhatsApp User"
        patient = await get_or_create_patient(self.db, tenant.id, from_number, name=patient_name)

        if profile_name and patient.name == "WhatsApp User":
            patient.name = profile_name
            self.db.add(patient)
            await self.db.flush()

        conversation = await get_or_create_conversation(self.db, tenant.id, patient.id, from_number)

        # Deduct credit for new conversations only
        if not conversation.messages:
            has_credit = await deduct_credit(self.db, tenant.id, conversation_id=conversation.id)
            if not has_credit:
                await send_whatsapp_message(from_number, OUT_OF_CREDITS_MSG)
                return OUT_OF_CREDITS_MSG

        await add_message(
            self.db, conversation.id, "user", body,
            whatsapp_message_id=message_data.get("message_sid"),
        )

        messages = await self._load_history(conversation.id)

        result = await self.db.execute(
            select(Doctor).where(Doctor.tenant_id == tenant.id, Doctor.is_active == True)  # noqa: E712
        )
        doctors = result.scalars().all()

        system_prompt = build_system_prompt(tenant, doctors)

        try:
            response = await generate_response(
                messages=messages,
                system_prompt=system_prompt,
                tools=APPOINTMENT_TOOLS,
            )

            response_text = await self._process_response(
                response, messages, system_prompt, tenant, patient, doctors
            )
        except Exception:
            logger.exception("Error generating Gemini response for tenant=%s", tenant.id)
            response_text = (
                "I'm sorry, I'm having trouble processing your request right now. "
                "Please try again in a moment or call the clinic directly."
            )

        await add_message(self.db, conversation.id, "assistant", response_text)
        await send_whatsapp_message(from_number, response_text)
        return response_text

    async def _resolve_tenant(self, whatsapp_number: str) -> Tenant | None:
        for number in [whatsapp_number, f"whatsapp:{whatsapp_number}"]:
            result = await self.db.execute(
                select(Tenant).where(
                    Tenant.whatsapp_number == number,
                    Tenant.is_active == True,  # noqa: E712
                )
            )
            tenant = result.scalar_one_or_none()
            if tenant:
                return tenant
        return None

    async def _load_history(self, conversation_id: uuid.UUID) -> list[dict]:
        result = await self.db.execute(
            select(Message)
            .where(Message.conversation_id == conversation_id)
            .order_by(Message.created_at.desc())
            .limit(MAX_HISTORY)
        )
        db_messages = list(reversed(result.scalars().all()))
        return [{"role": msg.role, "content": msg.content} for msg in db_messages]

    async def _process_response(
        self, response, messages, system_prompt, tenant, patient, doctors
    ) -> str:
        if not response.candidates:
            return "I'm sorry, I couldn't process your request. Please try again."

        candidate = response.candidates[0]
        parts = candidate.content.parts

        function_call_part = None
        text_part = None
        for part in parts:
            if hasattr(part, 'function_call') and part.function_call:
                function_call_part = part
                break
            if hasattr(part, 'text') and part.text and text_part is None:
                text_part = part

        if function_call_part:
            fn_name = function_call_part.function_call.name
            fn_args = dict(function_call_part.function_call.args) if function_call_part.function_call.args else {}

            logger.info("Function call: %s(%s)", fn_name, fn_args)

            result_data = await self._execute_function(fn_name, fn_args, tenant, patient, doctors)
            logger.info("Function result: %s", result_data.get("status"))

            try:
                followup = await generate_with_function_result(
                    messages=messages,
                    function_call_part=function_call_part,
                    function_result=result_data,
                    system_prompt=system_prompt,
                    tools=APPOINTMENT_TOOLS,
                )

                if followup.candidates:
                    # Check for chained function calls
                    for fp in followup.candidates[0].content.parts:
                        if hasattr(fp, 'function_call') and fp.function_call:
                            # Handle chained function call (e.g., check_slots then book)
                            fn2_name = fp.function_call.name
                            fn2_args = dict(fp.function_call.args) if fp.function_call.args else {}
                            logger.info("Chained function call: %s(%s)", fn2_name, fn2_args)
                            result2 = await self._execute_function(fn2_name, fn2_args, tenant, patient, doctors)
                            try:
                                followup2 = await generate_with_function_result(
                                    messages=messages,
                                    function_call_part=fp,
                                    function_result=result2,
                                    system_prompt=system_prompt,
                                    tools=APPOINTMENT_TOOLS,
                                )
                                if followup2.candidates:
                                    for fp2 in followup2.candidates[0].content.parts:
                                        if hasattr(fp2, 'text') and fp2.text:
                                            return fp2.text
                            except Exception:
                                logger.exception("Error in chained function followup")
                                return result2.get("message", "Request processed.")

                        if hasattr(fp, 'text') and fp.text:
                            return fp.text
            except Exception:
                logger.exception("Error in function result followup")
                # Fallback: format the result nicely
                if result_data.get("status") == "success":
                    return result_data.get("message", "Your request has been processed.")
                return result_data.get("message", "Something went wrong. Please try again.")

        if text_part:
            return text_part.text

        return "I'm sorry, I couldn't generate a response. Please try again."

    async def _execute_function(
        self, function_name: str, args: dict, tenant, patient, doctors
    ) -> dict:
        doctor_map = {d.name.lower(): d for d in doctors}
        # Also map without "dr. " prefix
        for d in doctors:
            name_no_prefix = d.name.lower().replace("dr. ", "").replace("dr ", "")
            doctor_map[name_no_prefix] = d

        try:
            if function_name == "check_available_slots":
                return await self._fn_check_slots(args, doctor_map, tenant, doctors)
            elif function_name == "book_appointment":
                return await self._fn_book_appointment(args, doctor_map, tenant, patient, doctors)
            elif function_name == "cancel_appointment":
                return await self._fn_cancel_appointment(args, tenant, patient)
            elif function_name == "get_patient_appointments":
                return await self._fn_get_appointments(tenant, patient)
        except Exception:
            logger.exception("Error executing function %s", function_name)
            return {"status": "error", "message": f"Error executing {function_name}. Please try again."}

        return {"status": "error", "message": "Unknown function"}

    def _find_doctor(self, doctor_name: str, doctor_map: dict, doctors: list) -> Doctor | None:
        """Find a doctor by name with fuzzy matching."""
        name = doctor_name.lower().strip()
        # Remove common prefixes
        for prefix in ["dr. ", "dr ", "doctor "]:
            if name.startswith(prefix):
                name = name[len(prefix):]

        # Exact match
        if name in doctor_map:
            return doctor_map[name]

        # Partial match
        for key, doc in doctor_map.items():
            if name in key or key in name:
                return doc

        return None

    async def _fn_check_slots(self, args, doctor_map, tenant, doctors) -> dict:
        doctor_name = args.get("doctor_name", "")
        date_str = args.get("date", "")

        doctor = self._find_doctor(doctor_name, doctor_map, doctors)
        if not doctor:
            return {
                "status": "error",
                "message": f"Doctor '{doctor_name}' not found",
                "available_doctors": [f"Dr. {d.name}" for d in doctors],
            }

        target_date = parse_flexible_date(date_str)
        if not target_date:
            return {"status": "error", "message": f"Could not understand the date '{date_str}'. Please ask the patient for a clearer date."}

        if target_date < date.today():
            return {"status": "error", "message": f"The date {target_date.isoformat()} is in the past. Please ask for a future date."}

        slots = await get_available_slots(self.db, doctor.id, tenant.id, target_date)
        available = [s for s in slots if s["available"]]

        if not available:
            # Check which days this doctor works
            working_days = []
            if doctor.schedules:
                day_names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
                working_days = [day_names[s.day_of_week] for s in doctor.schedules if s.is_active]

            return {
                "status": "success",
                "doctor_name": doctor.name,
                "date": target_date.isoformat(),
                "available_slots": [],
                "total_available": 0,
                "message": f"No available slots on {target_date.strftime('%A, %B %d')}.",
                "doctor_working_days": working_days,
            }

        return {
            "status": "success",
            "doctor_name": doctor.name,
            "date": target_date.isoformat(),
            "available_slots": [
                {"start_time": s["start_time"].strftime("%H:%M"), "end_time": s["end_time"].strftime("%H:%M")}
                for s in available
            ],
            "total_available": len(available),
        }

    async def _fn_book_appointment(self, args, doctor_map, tenant, patient, doctors) -> dict:
        doctor_name = args.get("doctor_name", "")
        date_str = args.get("date", "")
        time_str = args.get("time", "")
        patient_name = args.get("patient_name", patient.name)
        reason = args.get("reason")

        doctor = self._find_doctor(doctor_name, doctor_map, doctors)
        if not doctor:
            return {"status": "error", "message": f"Doctor '{doctor_name}' not found"}

        target_date = parse_flexible_date(date_str)
        if not target_date:
            return {"status": "error", "message": f"Could not understand the date '{date_str}'. Please ask for a clearer date."}

        target_time = parse_flexible_time(time_str)
        if not target_time:
            return {"status": "error", "message": f"Could not understand the time '{time_str}'. Please ask for a clearer time."}

        if target_date < date.today():
            return {"status": "error", "message": "Cannot book appointments in the past."}

        # Update patient name if needed
        if patient_name and patient_name != patient.name and patient.name in ("WhatsApp User", "Unknown"):
            patient.name = patient_name
            self.db.add(patient)
            await self.db.flush()

        try:
            appointment_data = AppointmentCreate(
                doctor_id=doctor.id,
                patient_id=patient.id,
                appointment_date=target_date,
                start_time=target_time,
                reason=reason,
                source="whatsapp",
            )
            appointment = await create_appointment(self.db, tenant.id, appointment_data)
            return {
                "status": "success",
                "message": "Appointment booked successfully",
                "appointment": {
                    "doctor_name": doctor.name,
                    "date": target_date.strftime("%A, %B %d, %Y"),
                    "time": target_time.strftime("%I:%M %p"),
                    "patient_name": patient.name,
                    "reason": reason or "General consultation",
                },
            }
        except Exception as e:
            error_msg = str(e)
            if "already booked" in error_msg.lower() or "conflict" in error_msg.lower():
                return {"status": "error", "message": "That time slot is already booked. Please choose a different time."}
            logger.exception("Error booking appointment")
            return {"status": "error", "message": "Could not book the appointment. Please try a different time."}

    async def _fn_cancel_appointment(self, args, tenant, patient) -> dict:
        reason = args.get("reason", "Patient requested cancellation via WhatsApp")

        result = await self.db.execute(
            select(Appointment).where(
                Appointment.patient_id == patient.id,
                Appointment.tenant_id == tenant.id,
                Appointment.status.in_(["scheduled", "confirmed"]),
                Appointment.appointment_date >= date.today(),
            ).order_by(Appointment.appointment_date, Appointment.start_time).limit(1)
        )
        apt = result.scalar_one_or_none()

        if not apt:
            return {"status": "error", "message": "No upcoming appointments found to cancel"}

        await cancel_appointment(self.db, apt.id, tenant.id, reason)
        return {
            "status": "success",
            "message": "Appointment cancelled",
            "cancelled_appointment": {
                "date": apt.appointment_date.strftime("%A, %B %d, %Y"),
                "time": apt.start_time.strftime("%I:%M %p"),
            },
        }

    async def _fn_get_appointments(self, tenant, patient) -> dict:
        result = await self.db.execute(
            select(Appointment).where(
                Appointment.patient_id == patient.id,
                Appointment.tenant_id == tenant.id,
                Appointment.status.in_(["scheduled", "confirmed"]),
                Appointment.appointment_date >= date.today(),
            ).order_by(Appointment.appointment_date, Appointment.start_time)
        )
        appointments = result.scalars().all()

        if not appointments:
            return {"status": "success", "appointments": [], "message": "No upcoming appointments"}

        return {
            "status": "success",
            "appointments": [
                {
                    "date": apt.appointment_date.strftime("%A, %B %d, %Y"),
                    "time": apt.start_time.strftime("%I:%M %p"),
                    "status": apt.status,
                }
                for apt in appointments
            ],
        }
