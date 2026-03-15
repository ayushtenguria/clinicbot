import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.credit import CreditBalance
from app.models.plan import Plan
from app.models.subscription import Subscription


async def get_subscription(
    db: AsyncSession, tenant_id: uuid.UUID
) -> Subscription | None:
    result = await db.execute(
        select(Subscription)
        .where(Subscription.tenant_id == tenant_id)
        .where(Subscription.status.in_(["active", "trial"]))
        .order_by(Subscription.created_at.desc())
        .limit(1)
    )
    return result.scalar_one_or_none()


async def check_limit(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    limit_type: str,
) -> bool:
    """Check if the tenant has remaining capacity for the given limit type.
    Returns True if within limits, False if limit exceeded.
    """
    subscription = await get_subscription(db, tenant_id)
    if not subscription:
        return False

    # Load plan
    result = await db.execute(select(Plan).where(Plan.id == subscription.plan_id))
    plan = result.scalar_one_or_none()
    if not plan:
        return False

    if limit_type == "credits":
        # Check credit balance
        bal_result = await db.execute(
            select(CreditBalance).where(CreditBalance.tenant_id == tenant_id)
        )
        bal = bal_result.scalar_one_or_none()
        if not bal:
            return False
        return bal.balance > 0
    elif limit_type == "doctors":
        return True  # Checked at doctor creation time

    return True
