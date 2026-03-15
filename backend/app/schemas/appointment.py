import uuid
from datetime import date, datetime, time

from pydantic import BaseModel


class AppointmentCreate(BaseModel):
    doctor_id: uuid.UUID
    patient_id: uuid.UUID
    appointment_date: date
    start_time: time
    reason: str | None = None
    notes: str | None = None
    source: str = "dashboard"


class AppointmentUpdate(BaseModel):
    appointment_date: date | None = None
    start_time: time | None = None
    status: str | None = None
    reason: str | None = None
    notes: str | None = None
    cancellation_reason: str | None = None


class AppointmentResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    doctor_id: uuid.UUID
    patient_id: uuid.UUID
    conversation_id: uuid.UUID | None = None
    appointment_date: date
    start_time: time
    end_time: time
    duration_minutes: int
    status: str
    reason: str | None = None
    notes: str | None = None
    cancellation_reason: str | None = None
    source: str
    doctor_name: str | None = None
    patient_name: str | None = None
    patient_phone: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_orm_with_names(cls, apt) -> "AppointmentResponse":
        data = cls.model_validate(apt)
        if apt.doctor:
            data.doctor_name = apt.doctor.name
        if apt.patient:
            data.patient_name = apt.patient.name
            data.patient_phone = apt.patient.phone_number
        return data


class CalendarEvent(BaseModel):
    id: uuid.UUID
    title: str
    start: datetime
    end: datetime
    status: str
    doctor_id: uuid.UUID
    patient_id: uuid.UUID
