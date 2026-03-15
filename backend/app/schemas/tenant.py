import uuid
from datetime import datetime

from pydantic import BaseModel

from app.schemas.auth import UserResponse


class TenantCreate(BaseModel):
    name: str
    slug: str
    phone_number: str | None = None
    whatsapp_number: str | None = None
    address: str | None = None
    timezone: str = "Asia/Kolkata"
    admin_email: str
    admin_password: str
    admin_full_name: str


class TenantUpdate(BaseModel):
    name: str | None = None
    phone_number: str | None = None
    whatsapp_number: str | None = None
    address: str | None = None
    timezone: str | None = None
    settings: dict | None = None


class TenantResponse(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    phone_number: str | None = None
    whatsapp_number: str | None = None
    address: str | None = None
    timezone: str
    settings: dict | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class SignupResponse(BaseModel):
    tenant: TenantResponse
    user: UserResponse
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
