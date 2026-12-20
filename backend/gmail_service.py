import base64
import os
import secrets
from email.message import EmailMessage
from pathlib import Path

from dotenv import load_dotenv
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build

load_dotenv()

# Minimal permissions: Gmail draft/send + Google Sheets export
SCOPES = [
    "https://www.googleapis.com/auth/gmail.compose",
    "https://www.googleapis.com/auth/spreadsheets",
]

TOKEN_PATH = Path(__file__).parent / "gmail_token.json"

# In-memory CSRF state store (local learning project ke liye simple aur safe)
_pending_states: set[str] = set()


def _get_client_config() -> dict:
    client_id = os.getenv("GOOGLE_CLIENT_ID")
    client_secret = os.getenv("GOOGLE_CLIENT_SECRET")
    redirect_uri = os.getenv(
        "GOOGLE_REDIRECT_URI", "http://127.0.0.1:8000/gmail/callback"
    )

    if (
        not client_id
        or not client_secret
        or client_id.startswith("your_")
        or client_secret.startswith("your_")
    ):
        raise ValueError(
            "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set in backend/.env."
        )

    return {
        "web": {
            "client_id": client_id,
            "client_secret": client_secret,
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "redirect_uris": [redirect_uri],
        }
    }


def _save_credentials(creds: Credentials) -> None:
    TOKEN_PATH.write_text(creds.to_json(), encoding="utf-8")
    # Restrictive file permission: sirf current OS user read/write kar sakta hai
    os.chmod(TOKEN_PATH, 0o600)


def _load_credentials() -> Credentials | None:
    if not TOKEN_PATH.exists():
        return None

    creds = Credentials.from_authorized_user_file(str(TOKEN_PATH), SCOPES)
    if creds.expired and creds.refresh_token:
        creds.refresh(Request())
        _save_credentials(creds)

    if not creds.valid:
        return None
    return creds


def is_gmail_connected() -> bool:
    try:
        return _load_credentials() is not None
    except Exception:
        return False


def create_auth_url() -> str:
    config = _get_client_config()
    redirect_uri = config["web"]["redirect_uris"][0]
    state = secrets.token_urlsafe(32)
    _pending_states.add(state)

    flow = Flow.from_client_config(config, scopes=SCOPES, redirect_uri=redirect_uri)
    auth_url, _ = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="consent",
        state=state,
    )
    return auth_url


def handle_oauth_callback(code: str, state: str) -> None:
    if state not in _pending_states:
        raise ValueError("Invalid OAuth state. Please try connecting Gmail again.")
    _pending_states.discard(state)

    config = _get_client_config()
    redirect_uri = config["web"]["redirect_uris"][0]
    flow = Flow.from_client_config(
        config, scopes=SCOPES, state=state, redirect_uri=redirect_uri
    )
    flow.fetch_token(code=code)
    _save_credentials(flow.credentials)


def disconnect_gmail() -> None:
    if TOKEN_PATH.exists():
        TOKEN_PATH.unlink()


def _build_raw_message(to_email: str, subject: str, body: str) -> str:
    message = EmailMessage()
    message["To"] = to_email
    message["Subject"] = subject
    message.set_content(body)
    return base64.urlsafe_b64encode(message.as_bytes()).decode("utf-8")


def get_google_credentials() -> Credentials:
    """Shared OAuth credentials helper for Gmail, Sheets, and Calendar."""
    creds = _load_credentials()
    if not creds:
        raise ValueError(
            "Google account is not connected. Connect it in Settings first."
        )
    return creds


def _get_gmail_service():
    creds = get_google_credentials()
    return build("gmail", "v1", credentials=creds)


def create_gmail_draft(to_email: str, subject: str, body: str) -> str:
    service = _get_gmail_service()
    raw = _build_raw_message(to_email, subject, body)
    draft = (
        service.users()
        .drafts()
        .create(userId="me", body={"message": {"raw": raw}})
        .execute()
    )
    return draft.get("id", "")


def send_gmail_message(to_email: str, subject: str, body: str) -> str:
    service = _get_gmail_service()
    raw = _build_raw_message(to_email, subject, body)
    sent = (
        service.users()
        .messages()
        .send(userId="me", body={"raw": raw})
        .execute()
    )
    return sent.get("id", "")
