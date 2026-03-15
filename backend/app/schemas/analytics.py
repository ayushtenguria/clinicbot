from pydantic import BaseModel


class DashboardStats(BaseModel):
    total_patients: int = 0
    total_appointments: int = 0
    total_conversations: int = 0
    total_doctors: int = 0
    appointments_today: int = 0
    appointments_this_week: int = 0
    appointments_this_month: int = 0
    active_conversations: int = 0
    completion_rate: float = 0.0
    cancellation_rate: float = 0.0


class TrendPoint(BaseModel):
    label: str
    value: int


class AnalyticsResponse(BaseModel):
    stats: DashboardStats
    appointment_trends: list[TrendPoint] = []
    conversation_trends: list[TrendPoint] = []
    top_doctors: list[dict] = []
    status_distribution: dict[str, int] = {}
