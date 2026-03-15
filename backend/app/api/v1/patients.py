import uuid

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select

from app.api.deps import CurrentTenant, DbSession
from app.models.patient import Patient
from app.schemas.patient import PatientCreate, PatientResponse, PatientUpdate
from app.utils.pagination import paginate

router = APIRouter()


@router.get("/", response_model=dict)
async def list_patients(
    tenant_id: CurrentTenant,
    db: DbSession,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str | None = None,
):
    query = select(Patient).where(Patient.tenant_id == tenant_id)
    if search:
        query = query.where(
            Patient.name.ilike(f"%{search}%") | Patient.phone_number.ilike(f"%{search}%")
        )
    query = query.order_by(Patient.created_at.desc())
    return await paginate(db, query, page, page_size, response_model=PatientResponse)


@router.get("/{patient_id}", response_model=PatientResponse)
async def get_patient(
    patient_id: uuid.UUID,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    result = await db.execute(
        select(Patient).where(Patient.id == patient_id, Patient.tenant_id == tenant_id)
    )
    patient = result.scalar_one_or_none()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")
    return patient


@router.post("/", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
async def create_patient(
    body: PatientCreate,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    patient = Patient(tenant_id=tenant_id, **body.model_dump())
    db.add(patient)
    await db.flush()
    await db.refresh(patient)
    return patient


@router.put("/{patient_id}", response_model=PatientResponse)
async def update_patient(
    patient_id: uuid.UUID,
    body: PatientUpdate,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    result = await db.execute(
        select(Patient).where(Patient.id == patient_id, Patient.tenant_id == tenant_id)
    )
    patient = result.scalar_one_or_none()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(patient, field, value)

    db.add(patient)
    await db.flush()
    await db.refresh(patient)
    return patient
