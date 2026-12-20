"""Initial multi-user schema with users and leads tables

Revision ID: 001_initial_multi_user
Revises:
Create Date: 2026-12-20
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "001_initial_multi_user"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("email", sa.String(), nullable=False),
        sa.Column("hashed_password", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_users_id", "users", ["id"])
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "leads",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("owner_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("email", sa.String(), nullable=False),
        sa.Column("phone", sa.String(), nullable=True),
        sa.Column("company", sa.String(), nullable=True),
        sa.Column("status", sa.String(), nullable=False, server_default="New"),
        sa.Column("follow_up_date", sa.DateTime(), nullable=True),
        sa.Column("follow_up_status", sa.String(), nullable=False, server_default="None"),
        sa.Column("requirements", sa.Text(), nullable=True),
        sa.Column("ai_intent", sa.String(), nullable=True),
        sa.Column("ai_priority", sa.String(), nullable=True),
        sa.Column("ai_urgency", sa.String(), nullable=True),
        sa.Column("ai_next_action", sa.String(), nullable=True),
        sa.Column("ai_summary", sa.Text(), nullable=True),
        sa.Column("email_status", sa.String(), nullable=False, server_default="Not Sent"),
        sa.Column("last_emailed_at", sa.DateTime(), nullable=True),
        sa.Column("notified_new_lead", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("notified_hot_lead", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("notified_follow_up_date", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.UniqueConstraint("owner_id", "email", name="uq_leads_owner_email"),
    )
    op.create_index("ix_leads_id", "leads", ["id"])
    op.create_index("ix_leads_owner_id", "leads", ["owner_id"])
    op.create_index("ix_leads_email", "leads", ["email"])


def downgrade() -> None:
    op.drop_index("ix_leads_email", table_name="leads")
    op.drop_index("ix_leads_owner_id", table_name="leads")
    op.drop_index("ix_leads_id", table_name="leads")
    op.drop_table("leads")

    op.drop_index("ix_users_email", table_name="users")
    op.drop_index("ix_users_id", table_name="users")
    op.drop_table("users")
