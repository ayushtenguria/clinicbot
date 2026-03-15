from fastapi import APIRouter

from app.api.v1.analytics import router as analytics_router
from app.api.v1.appointments import router as appointments_router
from app.api.v1.auth import router as auth_router
from app.api.v1.conversations import router as conversations_router
from app.api.v1.doctors import router as doctors_router
from app.api.v1.patients import router as patients_router
from app.api.v1.subscriptions import router as subscriptions_router
from app.api.v1.tenants import router as tenants_router
from app.api.v1.webhooks import router as webhooks_router

v1_router = APIRouter()

v1_router.include_router(auth_router, prefix="/auth", tags=["auth"])
v1_router.include_router(tenants_router, prefix="/tenants", tags=["tenants"])
v1_router.include_router(doctors_router, prefix="/doctors", tags=["doctors"])
v1_router.include_router(patients_router, prefix="/patients", tags=["patients"])
v1_router.include_router(appointments_router, prefix="/appointments", tags=["appointments"])
v1_router.include_router(conversations_router, prefix="/conversations", tags=["conversations"])
v1_router.include_router(subscriptions_router, prefix="/subscriptions", tags=["subscriptions"])
v1_router.include_router(analytics_router, prefix="/analytics", tags=["analytics"])
v1_router.include_router(webhooks_router, prefix="/webhooks", tags=["webhooks"])
