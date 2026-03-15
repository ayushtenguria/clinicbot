import uuid
from datetime import date, datetime

from pydantic import BaseModel


class PlanResponse(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    description: str | None = None
    price_usd: float
    price_inr: float
    max_doctors: int
    max_receptionists: int
    included_credits: int
    is_custom: bool
    features: dict | None = None
    is_active: bool
    sort_order: int
    # Computed field set by endpoint based on currency param
    price: float | None = None
    currency: str | None = None

    model_config = {"from_attributes": True}


class CreditPackResponse(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    credits: int
    price_usd: float
    price_inr: float
    is_active: bool
    price: float | None = None
    currency: str | None = None

    model_config = {"from_attributes": True}


class CreditBalanceResponse(BaseModel):
    balance: int
    total_purchased: int
    total_used: int
    auto_recharge: bool
    auto_recharge_threshold: int

    model_config = {"from_attributes": True}


class CreditTransactionResponse(BaseModel):
    id: uuid.UUID
    type: str
    amount: int
    balance_after: int
    description: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class SubscriptionResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    plan_id: uuid.UUID
    status: str
    billing_cycle: str
    current_period_start: date
    current_period_end: date
    plan: PlanResponse | None = None
    credits: CreditBalanceResponse | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class UpgradeRequest(BaseModel):
    plan_id: uuid.UUID
    billing_cycle: str = "monthly"


class PurchaseCreditsRequest(BaseModel):
    credit_pack_id: uuid.UUID


class AutoRechargeRequest(BaseModel):
    enabled: bool
    pack_id: uuid.UUID | None = None
    threshold: int = 10
