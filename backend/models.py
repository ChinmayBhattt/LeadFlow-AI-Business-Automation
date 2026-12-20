from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, nullable=False, unique=True, index=True)
    hashed_password = Column(String, nullable=False)
    created_at = Column(
        DateTime,
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    leads = relationship("Lead", back_populates="owner", cascade="all, delete-orphan")


class Lead(Base):
    __tablename__ = "leads"
    __table_args__ = (
        UniqueConstraint("owner_id", "email", name="uq_leads_owner_email"),
    )

    id = Column(Integer, primary_key=True, index=True)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, nullable=False, index=True)
    phone = Column(String, nullable=True)
    company = Column(String, nullable=True)
    status = Column(String, nullable=False, default="New")
    follow_up_date = Column(DateTime, nullable=True)
    follow_up_status = Column(String, nullable=False, default="None")
    requirements = Column(Text, nullable=True)
    ai_intent = Column(String, nullable=True)
    ai_priority = Column(String, nullable=True)
    ai_urgency = Column(String, nullable=True)
    ai_next_action = Column(String, nullable=True)
    ai_summary = Column(Text, nullable=True)
    email_status = Column(String, nullable=False, default="Not Sent")
    last_emailed_at = Column(DateTime, nullable=True)
    notified_new_lead = Column(Boolean, nullable=False, default=False)
    notified_hot_lead = Column(Boolean, nullable=False, default=False)
    notified_follow_up_date = Column(DateTime, nullable=True)
    created_at = Column(
        DateTime,
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    owner = relationship("User", back_populates="leads")
