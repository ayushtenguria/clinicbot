import uuid
from datetime import datetime, time

from pydantic import BaseModel


class ScheduleCreate(BaseModel):
    day_of_week: int  # 0=Monday, 6=Sunday
    start_time: time
    end_time: time
    is_active: bool = True


class ScheduleResponse(BaseModel):
    id: uuid.UUID
    day_of_week: int
    start_time: time
    end_time: time
    is_active: bool

    model_config = {"from_attributes": True}


class BreakCreate(BaseModel):
    day_of_week: int | None = None
    start_time: time
    end_time: time
    label: str | None = None


class BreakResponse(BaseModel):
    id: uuid.UUID
    day_of_week: int | None = None
    start_time: time
    end_time: time
    label: str | None = None

    model_config = {"from_attributes": True}


class DoctorCreate(BaseModel):
    name: str
    specialization: str | None = None
    qualification: str | None = None
    phone_number: str | None = None
    email: str | None = None
    bio: str | None = None
    consultation_duration_minutes: int = 15
    consultation_fee: int | None = None
    max_daily_appointments: int = 30
    schedules: list[ScheduleCreate] = []


class DoctorUpdate(BaseModel):
    name: str | None = None
    specialization: str | None = None
    qualification: str | None = None
    phone_number: str | None = None
    email: str | None = None
    bio: str | None = None
    consultation_duration_minutes: int | None = None
    consultation_fee: int | None = None
    max_daily_appointments: int | None = None
    is_active: bool | None = None


class DoctorResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    name: str
    specialization: str | None = None
    qualification: str | None = None
    phone_number: str | None = None
    email: str | None = None
    bio: str | None = None
    consultation_duration_minutes: int
    consultation_fee: int | None = None
    max_daily_appointments: int
    is_active: bool
    schedules: list[ScheduleResponse] = []
    breaks: list[BreakResponse] = []
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class SlotResponse(BaseModel):
    start_time: time
    end_time: time
    available: bool = True
