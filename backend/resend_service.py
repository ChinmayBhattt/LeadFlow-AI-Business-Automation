import os

import requests
from dotenv import load_dotenv

load_dotenv()

RESEND_API_URL = "https://api.resend.com/emails"


def get_resend_config() -> dict:
    api_key = os.getenv("RESEND_API_KEY", "").strip()
    default_from = os.getenv("RESEND_FROM_EMAIL", "onboarding@resend.dev").strip()
    configured = bool(api_key and not api_key.startswith("your_"))
    return {"configured": configured, "default_from": default_from}


def parse_email_list(raw: str | None) -> list[str]:
    """Comma-separated email string ko clean list mein convert karta hai."""
    if not raw:
        return []
    return [item.strip() for item in raw.split(",") if item.strip()]


def send_email_via_resend(
    from_email: str,
    to_emails: list[str],
    subject: str,
    body: str,
    cc_emails: list[str] | None = None,
    bcc_emails: list[str] | None = None,
) -> str:
    """Resend REST API se email send karta hai."""
    api_key = os.getenv("RESEND_API_KEY", "").strip()
    if not api_key or api_key.startswith("your_"):
        raise ValueError(
            "RESEND_API_KEY is not set. Add it to backend/.env from resend.com."
        )

    if not from_email.strip():
        raise ValueError("From email is required.")
    if not to_emails:
        raise ValueError("At least one 'To' email address is required.")

    payload: dict = {
        "from": from_email.strip(),
        "to": to_emails,
        "subject": subject.strip(),
        "text": body,
    }
    if cc_emails:
        payload["cc"] = cc_emails
    if bcc_emails:
        payload["bcc"] = bcc_emails

    response = requests.post(
        RESEND_API_URL,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        json=payload,
        timeout=10,
    )

    if response.status_code >= 400:
        try:
            detail = response.json().get("message") or response.text
        except Exception:
            detail = response.text
        raise RuntimeError(f"Resend error ({response.status_code}): {detail}")

    return response.json().get("id", "")
