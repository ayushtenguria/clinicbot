import uuid
from datetime import date

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.credit import CreditBalance, CreditTransaction
from app.models.plan import Plan
from app.models.subscription import Subscription
from app.models.tenant import Tenant
from app.models.user import User
from app.schemas.tenant import TenantCreate, TenantUpdate
from app.utils.security import hash_password


async def create_tenant(db: AsyncSession, data: TenantCreate) -> tuple[Tenant, User]:
    # Check slug uniqueness
    result = await db.execute(select(Tenant).where(Tenant.slug == data.slug))
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Tenant with this slug already exists",
        )

    # Check email uniqueness
    result = await db.execute(select(User).where(User.email == data.admin_email))
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User with this email already exists",
        )

    # Create tenant
    tenant = Tenant(
        name=data.name,
        slug=data.slug,
        phone_number=data.phone_number,
        whatsapp_number=data.whatsapp_number,
        address=data.address,
        timezone=data.timezone,
    )
    db.add(tenant)
    await db.flush()

    # Create admin user
    admin_user = User(
        tenant_id=tenant.id,
        email=data.admin_email,
        password_hash=hash_password(data.admin_password),
        full_name=data.admin_full_name,
        role="clinic_admin",
    )
    db.add(admin_user)
    await db.flush()

    # Assign starter plan with trial status
    result = await db.execute(
        select(Plan).where(Plan.slug == "starter", Plan.is_active == True).limit(1)  # noqa: E712
    )
    starter_plan = result.scalar_one_or_none()
    if starter_plan:
        today = date.today()
        subscription = Subscription(
            tenant_id=tenant.id,
            plan_id=starter_plan.id,
            status="trial",
            billing_cycle="monthly",
            current_period_start=today,
            current_period_end=today.replace(month=today.month + 1) if today.month < 12 else today.replace(year=today.year + 1, month=1),
        )
        db.add(subscription)
        await db.flush()

        # Create initial credit balance with included credits
        credit_balance = CreditBalance(
            tenant_id=tenant.id,
            balance=starter_plan.included_credits,
            total_purchased=starter_plan.included_credits,
        )
        db.add(credit_balance)

        # Record the welcome grant transaction
        transaction = CreditTransaction(
            tenant_id=tenant.id,
            type="monthly_grant",
            amount=starter_plan.included_credits,
            balance_after=starter_plan.included_credits,
            description=f"Welcome credits: {starter_plan.name} plan",
        )
        db.add(transaction)
        await db.flush()

    await db.refresh(tenant)
    await db.refresh(admin_user)
    return tenant, admin_user


async def get_tenant(db: AsyncSession, tenant_id: uuid.UUID) -> Tenant | None:
    result = await db.execute(select(Tenant).where(Tenant.id == tenant_id))
    return result.scalar_one_or_none()


async def update_tenant(
    db: AsyncSession, tenant_id: uuid.UUID, data: TenantUpdate
) -> Tenant | None:
    result = await db.execute(select(Tenant).where(Tenant.id == tenant_id))
    tenant = result.scalar_one_or_none()
    if not tenant:
        return None

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(tenant, field, value)

    db.add(tenant)
    await db.flush()
    await db.refresh(tenant)
    return tenant
