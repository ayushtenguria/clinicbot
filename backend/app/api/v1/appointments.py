import uuid
from datetime import date, datetime, timezone

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select

from app.api.deps import CurrentTenant, DbSession
from app.models.appointment import Appointment
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentResponse,
    AppointmentUpdate,
    CalendarEvent,
)
from app.services.appointment_service import create_appointment, cancel_appointment, get_appointments
from app.utils.pagination import paginate

router = APIRouter()


@router.get("/", response_model=dict)
async def list_appointments(
    tenant_id: CurrentTenant,
    db: DbSession,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    doctor_id: uuid.UUID | None = None,
    patient_id: uuid.UUID | None = None,
    status_filter: str | None = Query(None, alias="status"),
    date_from: date | None = None,
    date_to: date | None = None,
):
    return await get_appointments(
        db, tenant_id, page, page_size,
        doctor_id=doctor_id, patient_id=patient_id,
        status_filter=status_filter, date_from=date_from, date_to=date_to,
    )


@router.post("/", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
async def create_appointment_endpoint(
    body: AppointmentCreate,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    appointment = await create_appointment(db, tenant_id, body)
    return appointment


@router.get("/{appointment_id}", response_model=AppointmentResponse)
async def get_appointment(
    appointment_id: uuid.UUID,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    result = await db.execute(
        select(Appointment).where(
            Appointment.id == appointment_id, Appointment.tenant_id == tenant_id
        )
    )
    appointment = result.scalar_one_or_none()
    if not appointment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")
    return AppointmentResponse.from_orm_with_names(appointment)


@router.put("/{appointment_id}", response_model=AppointmentResponse)
async def update_appointment(
    appointment_id: uuid.UUID,
    body: AppointmentUpdate,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    result = await db.execute(
        select(Appointment).where(
            Appointment.id == appointment_id, Appointment.tenant_id == tenant_id
        )
    )
    appointment = result.scalar_one_or_none()
    if not appointment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")

    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(appointment, field, value)

    db.add(appointment)
    await db.flush()
    await db.refresh(appointment)
    return appointment


@router.post("/{appointment_id}/cancel", response_model=AppointmentResponse)
async def cancel_appointment_endpoint(
    appointment_id: uuid.UUID,
    tenant_id: CurrentTenant,
    db: DbSession,
    reason: str | None = None,
):
    appointment = await cancel_appointment(db, appointment_id, tenant_id, reason)
    if not appointment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")
    return appointment


@router.get("/calendar/events", response_model=list[CalendarEvent])
async def get_calendar_events(
    tenant_id: CurrentTenant,
    db: DbSession,
    start_date: date = Query(...),
    end_date: date = Query(...),
    doctor_id: uuid.UUID | None = None,
):
    query = select(Appointment).where(
        Appointment.tenant_id == tenant_id,
        Appointment.appointment_date >= start_date,
        Appointment.appointment_date <= end_date,
    )
    if doctor_id:
        query = query.where(Appointment.doctor_id == doctor_id)
    query = query.order_by(Appointment.appointment_date, Appointment.start_time)

    result = await db.execute(query)
    appointments = result.scalars().all()

    events = []
    for apt in appointments:
        start_dt = datetime.combine(apt.appointment_date, apt.start_time, tzinfo=timezone.utc)
        end_dt = datetime.combine(apt.appointment_date, apt.end_time, tzinfo=timezone.utc)
        patient_name = apt.patient.name if apt.patient else "Patient"
        doctor_name = apt.doctor.name if apt.doctor else "Doctor"
        events.append(CalendarEvent(
            id=apt.id,
            title=f"{patient_name} - Dr. {doctor_name}",
            start=start_dt,
            end=end_dt,
            status=apt.status,
            doctor_id=apt.doctor_id,
            patient_id=apt.patient_id,
        ))
    return events
