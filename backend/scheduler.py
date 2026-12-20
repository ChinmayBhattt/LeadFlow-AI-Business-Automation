from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from apscheduler.schedulers.background import BackgroundScheduler

import models
from database import SessionLocal
from telegram_service import send_telegram_message

IST = ZoneInfo("Asia/Kolkata")

scheduler = BackgroundScheduler(timezone=IST)


def check_due_follow_ups():
    """Har minute chalta hai aur Pending follow-ups ko Due mark karta hai."""
    db = SessionLocal()
    try:
        now_ist = datetime.now(IST)
        # SQLite mein naive UTC/local comparison avoid karne ke liye UTC normalize karo
        now_utc = now_ist.astimezone(timezone.utc).replace(tzinfo=None)

        pending_leads = (
            db.query(models.Lead)
            .filter(
                models.Lead.follow_up_status == "Pending",
                models.Lead.follow_up_date.is_not(None),
            )
            .all()
        )

        updated_count = 0
        for lead in pending_leads:
            follow_up = lead.follow_up_date
            if follow_up.tzinfo is not None:
                follow_up = follow_up.astimezone(timezone.utc).replace(tzinfo=None)

            if follow_up <= now_utc:
                lead.follow_up_status = "Due"
                updated_count += 1

                # 3. Telegram notification for due follow-up (same follow_up_date par sirf ek baar)
                already_notified = lead.notified_follow_up_date == follow_up
                if not already_notified:
                    due_ist = (
                        follow_up.replace(tzinfo=timezone.utc)
                        .astimezone(IST)
                        .strftime("%d %b %Y, %I:%M %p IST")
                    )
                    sent = send_telegram_message(
                        f"⏰ Follow-up Reminder Due!\n"
                        f"Lead: {lead.name}\n"
                        f"Company: {lead.company or '—'}\n"
                        f"Time: {due_ist}\n"
                        f"Email: {lead.email}"
                    )
                    if sent:
                        lead.notified_follow_up_date = follow_up

        if updated_count > 0:
            db.commit()
            print(
                f"[Scheduler {now_ist.strftime('%Y-%m-%d %H:%M IST')}] "
                f"Marked {updated_count} follow-up(s) as Due."
            )
    finally:
        db.close()


def start_scheduler():
    if not scheduler.running:
        scheduler.add_job(
            check_due_follow_ups,
            trigger="interval",
            minutes=1,
            id="check_due_follow_ups",
            replace_existing=True,
        )
        scheduler.start()


def stop_scheduler():
    if scheduler.running:
        scheduler.shutdown(wait=False)
