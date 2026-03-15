from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select

from app.api.deps import CurrentTenant, DbSession
from app.models.credit import CreditBalance, CreditPack, CreditTransaction
from app.models.plan import Plan
from app.models.subscription import Subscription
from app.schemas.subscription import (
    AutoRechargeRequest,
    CreditBalanceResponse,
    CreditPackResponse,
    CreditTransactionResponse,
    PlanResponse,
    PurchaseCreditsRequest,
    SubscriptionResponse,
    UpgradeRequest,
)

router = APIRouter()


@router.get("/plans", response_model=list[PlanResponse])
async def list_plans(
    db: DbSession,
    currency: str = Query("usd", pattern="^(usd|inr)$"),
):
    """List plans with geo-based pricing."""
    result = await db.execute(
        select(Plan).where(Plan.is_active == True).order_by(Plan.sort_order)  # noqa: E712
    )
    plans = result.scalars().all()
    response = []
    for plan in plans:
        plan_dict = PlanResponse.model_validate(plan)
        plan_dict.price = float(plan.price_usd if currency == "usd" else plan.price_inr)
        plan_dict.currency = currency.upper()
        response.append(plan_dict)
    return response


@router.get("/current", response_model=SubscriptionResponse | None)
async def get_current_subscription(
    tenant_id: CurrentTenant,
    db: DbSession,
):
    """Get current subscription with credit balance."""
    result = await db.execute(
        select(Subscription)
        .where(Subscription.tenant_id == tenant_id)
        .where(Subscription.status.in_(["active", "trial"]))
        .order_by(Subscription.created_at.desc())
        .limit(1)
    )
    sub = result.scalar_one_or_none()
    if not sub:
        return None

    resp = SubscriptionResponse.model_validate(sub)

    # Attach credit balance
    credit_result = await db.execute(
        select(CreditBalance).where(CreditBalance.tenant_id == tenant_id)
    )
    bal = credit_result.scalar_one_or_none()
    if bal:
        resp.credits = CreditBalanceResponse.model_validate(bal)

    return resp


@router.get("/credit-packs", response_model=list[CreditPackResponse])
async def list_credit_packs(
    db: DbSession,
    currency: str = Query("usd", pattern="^(usd|inr)$"),
):
    """List available credit top-up packs."""
    result = await db.execute(
        select(CreditPack).where(CreditPack.is_active == True).order_by(CreditPack.sort_order)  # noqa: E712
    )
    packs = result.scalars().all()
    response = []
    for pack in packs:
        pack_dict = CreditPackResponse.model_validate(pack)
        pack_dict.price = float(pack.price_usd if currency == "usd" else pack.price_inr)
        pack_dict.currency = currency.upper()
        response.append(pack_dict)
    return response


@router.post("/credits/purchase", response_model=CreditTransactionResponse)
async def purchase_credits(
    body: PurchaseCreditsRequest,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    """Purchase a credit pack (adds credits to balance)."""
    from app.services.credit_service import purchase_pack

    transaction = await purchase_pack(db, tenant_id, body.credit_pack_id)
    return transaction


@router.get("/credits/transactions", response_model=dict)
async def list_credit_transactions(
    tenant_id: CurrentTenant,
    db: DbSession,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    """List credit transaction history."""
    from app.utils.pagination import paginate

    query = (
        select(CreditTransaction)
        .where(CreditTransaction.tenant_id == tenant_id)
        .order_by(CreditTransaction.created_at.desc())
    )
    return await paginate(db, query, page, page_size, response_model=CreditTransactionResponse)


@router.put("/credits/auto-recharge", response_model=CreditBalanceResponse)
async def configure_auto_recharge(
    body: AutoRechargeRequest,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    """Configure auto-recharge settings."""
    from app.services.credit_service import get_or_create_balance

    balance = await get_or_create_balance(db, tenant_id)

    if body.enabled:
        if not body.pack_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="pack_id is required when enabling auto-recharge",
            )
        # Verify pack exists
        pack_result = await db.execute(
            select(CreditPack).where(CreditPack.id == body.pack_id, CreditPack.is_active == True)  # noqa: E712
        )
        if not pack_result.scalar_one_or_none():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Credit pack not found")

        balance.auto_recharge = True
        balance.auto_recharge_pack_id = body.pack_id
        balance.auto_recharge_threshold = body.threshold
    else:
        balance.auto_recharge = False
        balance.auto_recharge_pack_id = None

    db.add(balance)
    await db.flush()
    await db.refresh(balance)
    return balance


@router.post("/upgrade", response_model=SubscriptionResponse)
async def upgrade_subscription(
    body: UpgradeRequest,
    tenant_id: CurrentTenant,
    db: DbSession,
):
    # Verify the plan exists
    result = await db.execute(select(Plan).where(Plan.id == body.plan_id, Plan.is_active == True))  # noqa: E712
    plan = result.scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plan not found")

    # Get current subscription
    result = await db.execute(
        select(Subscription)
        .where(Subscription.tenant_id == tenant_id)
        .where(Subscription.status.in_(["active", "trial"]))
        .order_by(Subscription.created_at.desc())
        .limit(1)
    )
    current_sub = result.scalar_one_or_none()

    if current_sub:
        current_sub.plan_id = body.plan_id
        current_sub.billing_cycle = body.billing_cycle
        db.add(current_sub)
        await db.flush()
        await db.refresh(current_sub)
        return current_sub

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="No active subscription to upgrade",
    )
