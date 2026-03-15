import uuid
from datetime import date

from fastapi import APIRouter, HTTPException, Query, status

from app.api.deps import CurrentTenant, CurrentUser, DbSession
from app.models.doctor import Doctor, DoctorBreak, DoctorSchedule
from app.schemas.doctor import (
    BreakCreate,
    BreakResponse,
    DoctorCreate,
    DoctorResponse,
    DoctorUpdate,
    ScheduleCreate,
    ScheduleResponse,
    SlotResponse,
)
from app.services.appointment_service import get_available_slots
from app.utils.pagination import paginate
from sqlalchemy import select

router = APIRouter()


@router.get("/", response_model=dict)
async def list_doctors(
    tenant_id: CurrentTenant,
    db: DbSession,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    is_active: bool | None = None,
):
    query = select(Doctor).where(Doctor.tenant_id == tenant_id)
    if is_active is not None:
        query = query.where(Doctor.is_active == is_active)
    query = query.order_by(Doctor.name)
    return await paginate(db, query, page, page_size, response_model=DoctorResponse)


@router.post("/", response_model=DoctorResponse, status_code=status.HTTP_201_CREATED)
async def create_doctor(
    body: DoctorCreate,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    doctor = Doctor(
        tenant_id=tenant_id,
        name=body.name,
        specialization=body.specialization,
        qualification=body.qualification,
        phone_number=body.phone_number,
        email=body.email,
        bio=body.bio,
        consultation_duration_minutes=body.consultation_duration_minutes,
        consultation_fee=body.consultation_fee,
        max_daily_appointments=body.max_daily_appointments,
    )
    db.add(doctor)
    await db.flush()

    for schedule in body.schedules:
        db.add(DoctorSchedule(
            doctor_id=doctor.id,
            day_of_week=schedule.day_of_week,
            start_time=schedule.start_time,
            end_time=schedule.end_time,
            is_active=schedule.is_active,
        ))
    await db.flush()
    await db.refresh(doctor)
    return doctor


@router.get("/{doctor_id}", response_model=DoctorResponse)
async def get_doctor(
    doctor_id: uuid.UUID,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    result = await db.execute(
        select(Doctor).where(Doctor.id == doctor_id, Doctor.tenant_id == tenant_id)
    )
    doctor = result.scalar_one_or_none()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")
    return doctor


@router.put("/{doctor_id}", response_model=DoctorResponse)
async def update_doctor(
    doctor_id: uuid.UUID,
    body: DoctorUpdate,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    result = await db.execute(
        select(Doctor).where(Doctor.id == doctor_id, Doctor.tenant_id == tenant_id)
    )
    doctor = result.scalar_one_or_none()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")

    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(doctor, field, value)

    db.add(doctor)
    await db.flush()
    await db.refresh(doctor)
    return doctor


@router.delete("/{doctor_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_doctor(
    doctor_id: uuid.UUID,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    result = await db.execute(
        select(Doctor).where(Doctor.id == doctor_id, Doctor.tenant_id == tenant_id)
    )
    doctor = result.scalar_one_or_none()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")
    await db.delete(doctor)


@router.post("/{doctor_id}/schedules", response_model=ScheduleResponse, status_code=status.HTTP_201_CREATED)
async def add_schedule(
    doctor_id: uuid.UUID,
    body: ScheduleCreate,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    result = await db.execute(
        select(Doctor).where(Doctor.id == doctor_id, Doctor.tenant_id == tenant_id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")

    schedule = DoctorSchedule(
        doctor_id=doctor_id,
        day_of_week=body.day_of_week,
        start_time=body.start_time,
        end_time=body.end_time,
        is_active=body.is_active,
    )
    db.add(schedule)
    await db.flush()
    await db.refresh(schedule)
    return schedule


@router.post("/{doctor_id}/breaks", response_model=BreakResponse, status_code=status.HTTP_201_CREATED)
async def add_break(
    doctor_id: uuid.UUID,
    body: BreakCreate,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    result = await db.execute(
        select(Doctor).where(Doctor.id == doctor_id, Doctor.tenant_id == tenant_id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")

    doctor_break = DoctorBreak(
        doctor_id=doctor_id,
        day_of_week=body.day_of_week,
        start_time=body.start_time,
        end_time=body.end_time,
        label=body.label,
    )
    db.add(doctor_break)
    await db.flush()
    await db.refresh(doctor_break)
    return doctor_break


@router.get("/{doctor_id}/slots", response_model=list[SlotResponse])
async def get_slots(
    doctor_id: uuid.UUID,
    tenant_id: CurrentTenant,
    db: DbSession,
    target_date: date = Query(..., alias="date"),
):
    slots = await get_available_slots(db, doctor_id, tenant_id, target_date)
    return slots
