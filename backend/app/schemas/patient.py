import uuid
from datetime import date, datetime

from pydantic import BaseModel


class PatientCreate(BaseModel):
    name: str
    phone_number: str
    email: str | None = None
    date_of_birth: date | None = None
    gender: str | None = None
    address: str | None = None
    medical_history: str | None = None
    notes: str | None = None


class PatientUpdate(BaseModel):
    name: str | None = None
    email: str | None = None
    date_of_birth: date | None = None
    gender: str | None = None
    address: str | None = None
    medical_history: str | None = None
    notes: str | None = None


class PatientResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    name: str
    phone_number: str
    email: str | None = None
    date_of_birth: date | None = None
    gender: str | None = None
    address: str | None = None
    medical_history: str | None = None
    notes: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
