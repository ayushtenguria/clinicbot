import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.credit import CreditBalance, CreditPack, CreditTransaction


async def get_or_create_balance(db: AsyncSession, tenant_id: uuid.UUID) -> CreditBalance:
    """Get existing credit balance or create a new one with zero balance."""
    result = await db.execute(
        select(CreditBalance).where(CreditBalance.tenant_id == tenant_id)
    )
    balance = result.scalar_one_or_none()

    if not balance:
        balance = CreditBalance(tenant_id=tenant_id, balance=0, total_purchased=0, total_used=0)
        db.add(balance)
        await db.flush()
        await db.refresh(balance)

    return balance


async def deduct_credit(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    conversation_id: uuid.UUID | None = None,
) -> bool:
    """Deduct 1 credit for a new conversation.

    Returns True if credit was deducted, False if insufficient balance.
    """
    balance = await get_or_create_balance(db, tenant_id)

    if balance.balance <= 0:
        return False

    balance.balance -= 1
    balance.total_used += 1
    db.add(balance)

    transaction = CreditTransaction(
        tenant_id=tenant_id,
        type="usage",
        amount=-1,
        balance_after=balance.balance,
        description=f"Conversation with patient",
        reference_id=conversation_id,
    )
    db.add(transaction)
    await db.flush()

    # Check if auto-recharge is needed
    await check_auto_recharge(db, tenant_id)

    return True


async def purchase_pack(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    pack_id: uuid.UUID,
) -> CreditTransaction:
    """Purchase a credit pack and add credits to balance."""
    result = await db.execute(
        select(CreditPack).where(CreditPack.id == pack_id, CreditPack.is_active == True)  # noqa: E712
    )
    pack = result.scalar_one_or_none()
    if not pack:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Credit pack not found",
        )

    balance = await get_or_create_balance(db, tenant_id)
    balance.balance += pack.credits
    balance.total_purchased += pack.credits
    db.add(balance)

    transaction = CreditTransaction(
        tenant_id=tenant_id,
        type="purchase",
        amount=pack.credits,
        balance_after=balance.balance,
        description=f"Top-up: {pack.name}",
        credit_pack_id=pack.id,
    )
    db.add(transaction)
    await db.flush()
    await db.refresh(transaction)
    return transaction


async def check_auto_recharge(db: AsyncSession, tenant_id: uuid.UUID) -> None:
    """Auto-buy a credit pack if balance drops below threshold."""
    result = await db.execute(
        select(CreditBalance).where(CreditBalance.tenant_id == tenant_id)
    )
    balance = result.scalar_one_or_none()

    if not balance or not balance.auto_recharge or not balance.auto_recharge_pack_id:
        return

    if balance.balance < balance.auto_recharge_threshold:
        # Purchase the configured pack
        await purchase_pack(db, tenant_id, balance.auto_recharge_pack_id)
