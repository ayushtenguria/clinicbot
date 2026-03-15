import uuid
from datetime import date, datetime, time, timedelta

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.appointment import Appointment
from app.models.doctor import Doctor, DoctorBreak, DoctorSchedule
from app.schemas.appointment import AppointmentCreate
from app.utils.pagination import paginate


async def get_available_slots(
    db: AsyncSession,
    doctor_id: uuid.UUID,
    tenant_id: uuid.UUID,
    target_date: date,
) -> list[dict]:
    # Get doctor
    result = await db.execute(
        select(Doctor).where(Doctor.id == doctor_id, Doctor.tenant_id == tenant_id)
    )
    doctor = result.scalar_one_or_none()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")

    day_of_week = target_date.weekday()

    # Get schedule for this day
    result = await db.execute(
        select(DoctorSchedule).where(
            DoctorSchedule.doctor_id == doctor_id,
            DoctorSchedule.day_of_week == day_of_week,
            DoctorSchedule.is_active == True,  # noqa: E712
        )
    )
    schedules = result.scalars().all()
    if not schedules:
        return []

    # Get breaks for this day
    result = await db.execute(
        select(DoctorBreak).where(
            DoctorBreak.doctor_id == doctor_id,
            (DoctorBreak.day_of_week == day_of_week) | (DoctorBreak.day_of_week.is_(None)),
        )
    )
    breaks = result.scalars().all()

    # Get existing appointments for the day
    result = await db.execute(
        select(Appointment).where(
            Appointment.doctor_id == doctor_id,
            Appointment.appointment_date == target_date,
            Appointment.status.in_(["scheduled", "confirmed"]),
        )
    )
    existing_appointments = result.scalars().all()
    booked_times = {(apt.start_time, apt.end_time) for apt in existing_appointments}

    duration = timedelta(minutes=doctor.consultation_duration_minutes)
    slots = []

    for schedule in schedules:
        current = datetime.combine(target_date, schedule.start_time)
        end = datetime.combine(target_date, schedule.end_time)

        while current + duration <= end:
            slot_start = current.time()
            slot_end = (current + duration).time()

            # Check if in a break
            in_break = False
            for brk in breaks:
                if slot_start >= brk.start_time and slot_end <= brk.end_time:
                    in_break = True
                    break

            # Check if already booked
            is_booked = (slot_start, slot_end) in booked_times

            slots.append({
                "start_time": slot_start,
                "end_time": slot_end,
                "available": not in_break and not is_booked,
            })

            current += duration

    return slots


async def create_appointment(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    data: AppointmentCreate,
) -> Appointment:
    # Verify doctor belongs to tenant
    result = await db.execute(
        select(Doctor).where(Doctor.id == data.doctor_id, Doctor.tenant_id == tenant_id)
    )
    doctor = result.scalar_one_or_none()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")

    duration = timedelta(minutes=doctor.consultation_duration_minutes)
    start_dt = datetime.combine(data.appointment_date, data.start_time)
    end_time = (start_dt + duration).time()

    # Check for conflicts
    result = await db.execute(
        select(Appointment).where(
            Appointment.doctor_id == data.doctor_id,
            Appointment.appointment_date == data.appointment_date,
            Appointment.start_time == data.start_time,
            Appointment.status.in_(["scheduled", "confirmed"]),
        )
    )
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This time slot is already booked",
        )

    appointment = Appointment(
        tenant_id=tenant_id,
        doctor_id=data.doctor_id,
        patient_id=data.patient_id,
        appointment_date=data.appointment_date,
        start_time=data.start_time,
        end_time=end_time,
        duration_minutes=doctor.consultation_duration_minutes,
        reason=data.reason,
        notes=data.notes,
        source=data.source,
    )
    db.add(appointment)
    await db.flush()
    await db.refresh(appointment)
    return appointment


async def cancel_appointment(
    db: AsyncSession,
    appointment_id: uuid.UUID,
    tenant_id: uuid.UUID,
    reason: str | None = None,
) -> Appointment | None:
    result = await db.execute(
        select(Appointment).where(
            Appointment.id == appointment_id, Appointment.tenant_id == tenant_id
        )
    )
    appointment = result.scalar_one_or_none()
    if not appointment:
        return None

    appointment.status = "cancelled"
    appointment.cancellation_reason = reason
    db.add(appointment)
    await db.flush()
    await db.refresh(appointment)
    return appointment


async def get_appointments(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    page: int = 1,
    page_size: int = 20,
    doctor_id: uuid.UUID | None = None,
    patient_id: uuid.UUID | None = None,
    status_filter: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> dict:
    query = select(Appointment).where(Appointment.tenant_id == tenant_id)

    if doctor_id:
        query = query.where(Appointment.doctor_id == doctor_id)
    if patient_id:
        query = query.where(Appointment.patient_id == patient_id)
    if status_filter:
        query = query.where(Appointment.status == status_filter)
    if date_from:
        query = query.where(Appointment.appointment_date >= date_from)
    if date_to:
        query = query.where(Appointment.appointment_date <= date_to)

    from sqlalchemy import func as sqlfunc
    from app.schemas.appointment import AppointmentResponse

    query = query.order_by(Appointment.appointment_date.desc(), Appointment.start_time.desc())

    # Count
    count_query = select(sqlfunc.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar() or 0

    # Fetch page
    page = max(1, page)
    page_size = min(max(1, page_size), 100)
    offset = (page - 1) * page_size
    result = await db.execute(query.offset(offset).limit(page_size))
    items = result.scalars().all()

    total_pages = (total + page_size - 1) // page_size

    return {
        "items": [AppointmentResponse.from_orm_with_names(apt).model_dump(mode="json") for apt in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }
