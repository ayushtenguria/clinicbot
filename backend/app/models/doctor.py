import uuid

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text, Time
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Doctor(Base):
    __tablename__ = "doctors"

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    specialization: Mapped[str | None] = mapped_column(String(255))
    qualification: Mapped[str | None] = mapped_column(String(255))
    phone_number: Mapped[str | None] = mapped_column(String(20))
    email: Mapped[str | None] = mapped_column(String(255))
    bio: Mapped[str | None] = mapped_column(Text)
    consultation_duration_minutes: Mapped[int] = mapped_column(Integer, default=15)
    consultation_fee: Mapped[int | None] = mapped_column(Integer)
    max_daily_appointments: Mapped[int] = mapped_column(Integer, default=30)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    metadata_: Mapped[dict | None] = mapped_column("metadata", JSONB, default=dict)

    # relationships
    tenant = relationship("Tenant", back_populates="doctors", lazy="selectin")
    user = relationship("User", lazy="selectin")
    schedules = relationship("DoctorSchedule", back_populates="doctor", lazy="selectin", cascade="all, delete-orphan")
    breaks = relationship("DoctorBreak", back_populates="doctor", lazy="selectin", cascade="all, delete-orphan")
    appointments = relationship("Appointment", back_populates="doctor", lazy="selectin")


class DoctorSchedule(Base):
    __tablename__ = "doctor_schedules"

    doctor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    day_of_week: Mapped[int] = mapped_column(Integer, nullable=False)  # 0=Monday, 6=Sunday
    start_time: Mapped[str] = mapped_column(Time, nullable=False)
    end_time: Mapped[str] = mapped_column(Time, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")

    # relationships
    doctor = relationship("Doctor", back_populates="schedules")


class DoctorBreak(Base):
    __tablename__ = "doctor_breaks"

    doctor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    day_of_week: Mapped[int | None] = mapped_column(Integer, nullable=True)  # null = all days
    start_time: Mapped[str] = mapped_column(Time, nullable=False)
    end_time: Mapped[str] = mapped_column(Time, nullable=False)
    label: Mapped[str | None] = mapped_column(String(100))  # e.g., "Lunch Break"

    # relationships
    doctor = relationship("Doctor", back_populates="breaks")
