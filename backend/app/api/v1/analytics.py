from fastapi import APIRouter, Query

from app.api.deps import CurrentTenant, DbSession
from app.schemas.analytics import AnalyticsResponse, DashboardStats
from app.services.analytics_service import get_dashboard_stats, get_trends

router = APIRouter()


@router.get("/dashboard", response_model=DashboardStats)
async def dashboard_stats(
    tenant_id: CurrentTenant,
    db: DbSession,
):
    return await get_dashboard_stats(db, tenant_id)


@router.get("/trends", response_model=AnalyticsResponse)
async def trends(
    tenant_id: CurrentTenant,
    db: DbSession,
    days: int = Query(30, ge=7, le=90),
):
    return await get_trends(db, tenant_id, days)
