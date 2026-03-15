from sqlalchemy import Boolean, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Plan(Base):
    __tablename__ = "plans"

    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    slug: Mapped[str] = mapped_column(String(100), nullable=False, unique=True, index=True)
    description: Mapped[str | None] = mapped_column(Text)
    price_usd: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False, default=0)
    price_inr: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False, default=0)
    max_doctors: Mapped[int] = mapped_column(Integer, default=1)  # -1 for unlimited
    max_receptionists: Mapped[int] = mapped_column(Integer, default=1)  # AI receptionist lines
    included_credits: Mapped[int] = mapped_column(Integer, default=0)  # monthly credits, -1 for custom
    is_custom: Mapped[bool] = mapped_column(Boolean, default=False)  # enterprise/custom flag
    features: Mapped[dict | None] = mapped_column(JSONB, default=dict)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    # relationships
    subscriptions = relationship("Subscription", back_populates="plan", lazy="selectin")
