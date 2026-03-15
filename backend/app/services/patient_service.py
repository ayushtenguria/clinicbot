import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.patient import Patient
from app.utils.pagination import paginate


async def get_or_create_patient(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    phone_number: str,
    name: str = "Unknown",
) -> Patient:
    result = await db.execute(
        select(Patient).where(
            Patient.tenant_id == tenant_id,
            Patient.phone_number == phone_number,
        )
    )
    patient = result.scalar_one_or_none()

    if patient:
        return patient

    patient = Patient(
        tenant_id=tenant_id,
        phone_number=phone_number,
        name=name,
    )
    db.add(patient)
    await db.flush()
    await db.refresh(patient)
    return patient


async def get_patients(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
) -> dict:
    query = select(Patient).where(Patient.tenant_id == tenant_id)
    if search:
        query = query.where(
            Patient.name.ilike(f"%{search}%") | Patient.phone_number.ilike(f"%{search}%")
        )
    query = query.order_by(Patient.created_at.desc())
    return await paginate(db, query, page, page_size)


async def get_patient(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    patient_id: uuid.UUID,
) -> Patient | None:
    result = await db.execute(
        select(Patient).where(Patient.id == patient_id, Patient.tenant_id == tenant_id)
    )
    return result.scalar_one_or_none()
