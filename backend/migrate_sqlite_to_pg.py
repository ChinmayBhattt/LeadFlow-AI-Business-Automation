"""One-time script to copy existing SQLite leads into PostgreSQL safely.

Usage:
  DATABASE_URL=postgresql://user:pass@localhost:5432/leadflow \
  MIGRATION_OWNER_EMAIL=admin@leadflow.local \
  MIGRATION_OWNER_PASSWORD=ChangeMe123! \
  python migrate_sqlite_to_pg.py
"""
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

import models
from auth import hash_password
from database import Base

load_dotenv()


def parse_dt(value):
    if not value:
        return None
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00")).replace(tzinfo=None)
    except ValueError:
        return None


def migrate():
    sqlite_path = Path(os.getenv("SQLITE_PATH", "leadflow.db"))
    pg_url = os.getenv("DATABASE_URL", "")
    owner_email = os.getenv("MIGRATION_OWNER_EMAIL", "admin@leadflow.local").strip().lower()
    owner_password = os.getenv("MIGRATION_OWNER_PASSWORD", "ChangeMe123!")

    if not sqlite_path.exists():
        raise FileNotFoundError(f"SQLite file not found: {sqlite_path}")
    if not pg_url.startswith("postgresql"):
        raise ValueError("Set DATABASE_URL to your PostgreSQL connection string.")

    pg_engine = create_engine(pg_url)
    Base.metadata.create_all(bind=pg_engine)
    PgSession = sessionmaker(bind=pg_engine)

    sqlite_conn = sqlite3.connect(str(sqlite_path))
    sqlite_conn.row_factory = sqlite3.Row
    rows = sqlite_conn.execute("SELECT * FROM leads").fetchall()
    sqlite_conn.close()

    with PgSession() as db:
        owner = db.query(models.User).filter(models.User.email == owner_email).first()
        if not owner:
            owner = models.User(
                name="Migrated Owner",
                email=owner_email,
                hashed_password=hash_password(owner_password),
            )
            db.add(owner)
            db.commit()
            db.refresh(owner)

        existing_emails = {
            r[0].lower()
            for r in db.query(models.Lead.email)
            .filter(models.Lead.owner_id == owner.id)
            .all()
        }

        copied = 0
        skipped = 0
        for row in rows:
            row_dict = dict(row)
            email = (row_dict.get("email") or "").strip().lower()
            if not email or email in existing_emails:
                skipped += 1
                continue

            lead = models.Lead(
                owner_id=owner.id,
                name=row_dict.get("name") or "Unknown",
                email=email,
                phone=row_dict.get("phone"),
                company=row_dict.get("company"),
                status=row_dict.get("status") or "New",
                follow_up_date=parse_dt(row_dict.get("follow_up_date")),
                follow_up_status=row_dict.get("follow_up_status") or "None",
                requirements=row_dict.get("requirements"),
                ai_intent=row_dict.get("ai_intent"),
                ai_priority=row_dict.get("ai_priority"),
                ai_urgency=row_dict.get("ai_urgency"),
                ai_next_action=row_dict.get("ai_next_action"),
                ai_summary=row_dict.get("ai_summary"),
                email_status=row_dict.get("email_status") or "Not Sent",
                last_emailed_at=parse_dt(row_dict.get("last_emailed_at")),
                notified_new_lead=bool(row_dict.get("notified_new_lead", 0)),
                notified_hot_lead=bool(row_dict.get("notified_hot_lead", 0)),
                notified_follow_up_date=parse_dt(row_dict.get("notified_follow_up_date")),
                created_at=parse_dt(row_dict.get("created_at")) or datetime.now(timezone.utc),
            )
            db.add(lead)
            existing_emails.add(email)
            copied += 1

        db.commit()

        # Sync PostgreSQL sequences so future inserts never collide on ID
        db.execute(
            text("SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM users), 1))")
        )
        db.execute(
            text("SELECT setval(pg_get_serial_sequence('leads', 'id'), COALESCE((SELECT MAX(id) FROM leads), 1))")
        )
        db.commit()

    print(f"Migration complete! Copied {copied} lead(s), skipped {skipped}.")


if __name__ == "__main__":
    migrate()
