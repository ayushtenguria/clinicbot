import uuid
from datetime import date, timedelta

from sqlalchemy import Select, and_, case, cast, func, select, String
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.appointment import Appointment
from app.models.conversation import Conversation
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.schemas.analytics import AnalyticsResponse, DashboardStats, TrendPoint


async def get_dashboard_stats(
    db: AsyncSession, tenant_id: uuid.UUID
) -> DashboardStats:
    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    month_start = today.replace(day=1)

    # Total patients
    result = await db.execute(
        select(func.count(Patient.id)).where(Patient.tenant_id == tenant_id)
    )
    total_patients = result.scalar() or 0

    # Total appointments
    result = await db.execute(
        select(func.count(Appointment.id)).where(Appointment.tenant_id == tenant_id)
    )
    total_appointments = result.scalar() or 0

    # Total conversations
    result = await db.execute(
        select(func.count(Conversation.id)).where(Conversation.tenant_id == tenant_id)
    )
    total_conversations = result.scalar() or 0

    # Total doctors
    result = await db.execute(
        select(func.count(Doctor.id)).where(
            Doctor.tenant_id == tenant_id, Doctor.is_active == True  # noqa: E712
        )
    )
    total_doctors = result.scalar() or 0

    # Appointments today
    result = await db.execute(
        select(func.count(Appointment.id)).where(
            Appointment.tenant_id == tenant_id,
            Appointment.appointment_date == today,
        )
    )
    appointments_today = result.scalar() or 0

    # Appointments this week
    result = await db.execute(
        select(func.count(Appointment.id)).where(
            Appointment.tenant_id == tenant_id,
            Appointment.appointment_date >= week_start,
            Appointment.appointment_date <= today,
        )
    )
    appointments_this_week = result.scalar() or 0

    # Appointments this month
    result = await db.execute(
        select(func.count(Appointment.id)).where(
            Appointment.tenant_id == tenant_id,
            Appointment.appointment_date >= month_start,
            Appointment.appointment_date <= today,
        )
    )
    appointments_this_month = result.scalar() or 0

    # Active conversations
    result = await db.execute(
        select(func.count(Conversation.id)).where(
            Conversation.tenant_id == tenant_id,
            Conversation.status == "active",
        )
    )
    active_conversations = result.scalar() or 0

    # Completion and cancellation rates
    if total_appointments > 0:
        result = await db.execute(
            select(func.count(Appointment.id)).where(
                Appointment.tenant_id == tenant_id,
                Appointment.status == "completed",
            )
        )
        completed = result.scalar() or 0

        result = await db.execute(
            select(func.count(Appointment.id)).where(
                Appointment.tenant_id == tenant_id,
                Appointment.status == "cancelled",
            )
        )
        cancelled = result.scalar() or 0

        completion_rate = round(completed / total_appointments * 100, 1)
        cancellation_rate = round(cancelled / total_appointments * 100, 1)
    else:
        completion_rate = 0.0
        cancellation_rate = 0.0

    return DashboardStats(
        total_patients=total_patients,
        total_appointments=total_appointments,
        total_conversations=total_conversations,
        total_doctors=total_doctors,
        appointments_today=appointments_today,
        appointments_this_week=appointments_this_week,
        appointments_this_month=appointments_this_month,
        active_conversations=active_conversations,
        completion_rate=completion_rate,
        cancellation_rate=cancellation_rate,
    )


async def get_trends(
    db: AsyncSession, tenant_id: uuid.UUID, days: int = 30
) -> AnalyticsResponse:
    stats = await get_dashboard_stats(db, tenant_id)
    today = date.today()
    start_date = today - timedelta(days=days)

    # Appointment trends by day
    result = await db.execute(
        select(
            cast(Appointment.appointment_date, String).label("day"),
            func.count(Appointment.id).label("count"),
        )
        .where(
            Appointment.tenant_id == tenant_id,
            Appointment.appointment_date >= start_date,
        )
        .group_by(Appointment.appointment_date)
        .order_by(Appointment.appointment_date)
    )
    appointment_trends = [
        TrendPoint(label=row.day, value=row.count) for row in result.all()
    ]

    # Conversation trends by day
    result = await db.execute(
        select(
            cast(func.date(Conversation.created_at), String).label("day"),
            func.count(Conversation.id).label("count"),
        )
        .where(
            Conversation.tenant_id == tenant_id,
            Conversation.created_at >= start_date,
        )
        .group_by(func.date(Conversation.created_at))
        .order_by(func.date(Conversation.created_at))
    )
    conversation_trends = [
        TrendPoint(label=row.day, value=row.count) for row in result.all()
    ]

    # Top doctors by appointment count
    result = await db.execute(
        select(
            Doctor.name,
            func.count(Appointment.id).label("appointment_count"),
        )
        .join(Appointment, Appointment.doctor_id == Doctor.id)
        .where(
            Doctor.tenant_id == tenant_id,
            Appointment.appointment_date >= start_date,
        )
        .group_by(Doctor.id, Doctor.name)
        .order_by(func.count(Appointment.id).desc())
        .limit(5)
    )
    top_doctors = [
        {"name": row.name, "appointments": row.appointment_count}
        for row in result.all()
    ]

    # Status distribution
    result = await db.execute(
        select(
            Appointment.status,
            func.count(Appointment.id).label("count"),
        )
        .where(Appointment.tenant_id == tenant_id)
        .group_by(Appointment.status)
    )
    status_distribution = {row.status: row.count for row in result.all()}

    return AnalyticsResponse(
        stats=stats,
        appointment_trends=appointment_trends,
        conversation_trends=conversation_trends,
        top_doctors=top_doctors,
        status_distribution=status_distribution,
    )
