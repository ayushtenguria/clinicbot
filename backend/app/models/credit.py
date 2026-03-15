import uuid

from sqlalchemy import Boolean, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class CreditPack(Base):
    __tablename__ = "credit_packs"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), nullable=False, unique=True, index=True)
    credits: Mapped[int] = mapped_column(Integer, nullable=False)
    price_usd: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    price_inr: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class CreditBalance(Base):
    __tablename__ = "credit_balances"

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, unique=True, index=True
    )
    balance: Mapped[int] = mapped_column(Integer, default=0)
    total_purchased: Mapped[int] = mapped_column(Integer, default=0)
    total_used: Mapped[int] = mapped_column(Integer, default=0)
    auto_recharge: Mapped[bool] = mapped_column(Boolean, default=False)
    auto_recharge_pack_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("credit_packs.id", ondelete="SET NULL"), nullable=True
    )
    auto_recharge_threshold: Mapped[int] = mapped_column(Integer, default=10)

    # relationships
    tenant = relationship("Tenant", lazy="selectin")
    auto_recharge_pack = relationship("CreditPack", lazy="selectin")


class CreditTransaction(Base):
    __tablename__ = "credit_transactions"

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True
    )
    type: Mapped[str] = mapped_column(
        String(30), nullable=False
    )  # purchase, monthly_grant, usage, refund, adjustment
    amount: Mapped[int] = mapped_column(Integer, nullable=False)  # positive=in, negative=out
    balance_after: Mapped[int] = mapped_column(Integer, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    reference_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    credit_pack_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("credit_packs.id", ondelete="SET NULL"), nullable=True
    )

    # relationships
    tenant = relationship("Tenant", lazy="selectin")
    credit_pack = relationship("CreditPack", lazy="selectin")
