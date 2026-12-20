import os
from collections import defaultdict
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from io import BytesIO
from typing import List

import pandas as pd
import requests as http_requests
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse, StreamingResponse
from pydantic import BaseModel, ValidationError
from sqlalchemy import text
from sqlalchemy.orm import Session

import models
from ai_service import analyze_lead_requirements, generate_lead_email
from auth import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from database import Base, engine, get_db
from gmail_service import (
    create_auth_url,
    create_gmail_draft,
    disconnect_gmail,
    handle_oauth_callback,
    is_gmail_connected,
    send_gmail_message,
)
from resend_service import (
    get_resend_config,
    parse_email_list,
    send_email_via_resend,
)
from scheduler import start_scheduler, stop_scheduler
from sheets_service import export_leads_to_sheet
from telegram_service import send_telegram_message
from schemas import (
    EmailGenerateRequest,
    GeneratedEmail,
    GmailDraftRequest,
    GmailSendRequest,
    LeadCreate,
    LeadResponse,
    LeadUpdate,
    ResendSendRequest,
    SheetsExportRequest,
    TokenResponse,
    UserLogin,
    UserRegister,
    UserResponse,
)
from scraper import scrape_website

# App start hote hi SQLite file aur `leads` table create kar dega (agar already nahi hai)
Base.metadata.create_all(bind=engine)


def ensure_extra_columns():
    """Local SQLite ke liye purani leadflow.db mein missing columns add karta hai."""
    if not str(engine.url).startswith("sqlite"):
        return
    new_columns = [
        ("owner_id", "INTEGER"),
        ("follow_up_date", "DATETIME"),
        ("follow_up_status", "VARCHAR NOT NULL DEFAULT 'None'"),
        ("requirements", "TEXT"),
        ("ai_intent", "VARCHAR"),
        ("ai_priority", "VARCHAR"),
        ("ai_urgency", "VARCHAR"),
        ("ai_next_action", "VARCHAR"),
        ("ai_summary", "TEXT"),
        ("email_status", "VARCHAR NOT NULL DEFAULT 'Not Sent'"),
        ("last_emailed_at", "DATETIME"),
        ("notified_new_lead", "BOOLEAN NOT NULL DEFAULT 0"),
        ("notified_hot_lead", "BOOLEAN NOT NULL DEFAULT 0"),
        ("notified_follow_up_date", "DATETIME"),
    ]
    with engine.begin() as conn:
        existing = {row[1] for row in conn.execute(text("PRAGMA table_info(leads)"))}
        for col_name, col_type in new_columns:
            if col_name not in existing:
                conn.execute(text(f"ALTER TABLE leads ADD COLUMN {col_name} {col_type}"))


ensure_extra_columns()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    start_scheduler()
    try:
        yield
    finally:
        stop_scheduler()


def to_utc_naive(dt):
    """Timezone-aware datetime ko UTC naive datetime mein convert karta hai."""
    if dt is None:
        return None
    if dt.tzinfo is not None:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


app = FastAPI(title="LeadFlow AI API", lifespan=lifespan)

# Allow the Next.js frontend (http://localhost:3000) to call this backend
origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def clean_cell(value):
    """Pandas NaN/empty value ko Python None ya clean string mein convert karta hai."""
    if pd.isna(value):
        return None
    text = str(value).strip()
    return text if text else None


@app.get("/")
def read_root():
    return {"message": "LeadFlow AI Backend is Running"}


# AUTH — Register, Login, Current User
@app.post("/auth/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_user(payload: UserRegister, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists",
        )

    user = models.User(
        name=payload.name.strip(),
        email=payload.email,
        hashed_password=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email)
    return {"access_token": token, "token_type": "bearer", "user": user}


@app.post("/auth/login", response_model=TokenResponse)
def login_user(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    token = create_access_token(user.id, user.email)
    return {"access_token": token, "token_type": "bearer", "user": user}


@app.get("/auth/me", response_model=UserResponse)
def read_current_user(current_user: models.User = Depends(get_current_user)):
    return current_user


class ScrapeRequest(BaseModel):
    url: str


# WEB SCRAPER — Extract public business details from a single permitted URL
@app.post("/scrape")
def scrape_url(
    payload: ScrapeRequest,
    current_user: models.User = Depends(get_current_user),
):
    try:
        return scrape_website(payload.url)
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(err),
        )
    except http_requests.RequestException:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to fetch the website. It may be unreachable or blocking requests.",
        )


# EXCEL IMPORT — Upload Excel file, clean duplicates, validate, save to SQLite
@app.post("/leads/import")
async def import_leads_excel(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if not file.filename or not file.filename.lower().endswith((".xlsx", ".xls")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please upload a valid Excel file (.xlsx or .xls)",
        )

    contents = await file.read()
    try:
        df = pd.read_excel(BytesIO(contents))
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not read the Excel file. Please check the file format.",
        )

    # Column names ko lowercase + trim kar lo (e.g. "Email " -> "email")
    df.columns = [str(col).strip().lower() for col in df.columns]

    required_columns = {"name", "email"}
    if not required_columns.issubset(df.columns):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Excel file must contain at least 'name' and 'email' columns.",
        )

    total_rows = len(df)
    if total_rows == 0:
        return {
            "message": "Excel file is empty",
            "added": 0,
            "skipped_duplicates": 0,
            "skipped_invalid": 0,
        }

    # Normalized email column banakar file ke andar ke duplicates hatao
    df["email_clean"] = df["email"].apply(
        lambda v: str(v).strip().lower() if not pd.isna(v) and str(v).strip() else None
    )

    before_dedup = len(df)
    # Empty email wali rows alag count hongi; non-empty duplicates drop hongi
    non_empty = df[df["email_clean"].notna()].drop_duplicates(
        subset=["email_clean"], keep="first"
    )
    empty_email_count = int(df["email_clean"].isna().sum())
    file_duplicates = (before_dedup - empty_email_count) - len(non_empty)

    # Sirf current user ke existing emails ka set
    existing_emails = {
        row[0].lower()
        for row in db.query(models.Lead.email)
        .filter(models.Lead.owner_id == current_user.id)
        .all()
    }

    added = 0
    db_duplicates = 0
    invalid_rows = empty_email_count

    for _, row in non_empty.iterrows():
        email = row["email_clean"]

        if email in existing_emails:
            db_duplicates += 1
            continue

        raw_status = clean_cell(row.get("status")) if "status" in df.columns else None
        payload = {
            "name": clean_cell(row.get("name")) or "",
            "email": email,
            "phone": clean_cell(row.get("phone")) if "phone" in df.columns else None,
            "company": clean_cell(row.get("company")) if "company" in df.columns else None,
            "status": raw_status or "New",
        }

        try:
            validated = LeadCreate(**payload)
        except ValidationError:
            invalid_rows += 1
            continue

        new_lead = models.Lead(**validated.model_dump(), owner_id=current_user.id)
        db.add(new_lead)
        existing_emails.add(validated.email)
        added += 1

    db.commit()

    return {
        "message": "Excel import completed",
        "added": added,
        "skipped_duplicates": file_duplicates + db_duplicates,
        "skipped_invalid": invalid_rows,
    }


# EXCEL EXPORT — Download all leads from SQLite as an .xlsx file
@app.get("/leads/export")
def export_leads_excel(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    leads = (
        db.query(models.Lead)
        .filter(models.Lead.owner_id == current_user.id)
        .order_by(models.Lead.id.desc())
        .all()
    )

    rows = [
        {
            "id": lead.id,
            "name": lead.name,
            "email": lead.email,
            "phone": lead.phone or "",
            "company": lead.company or "",
            "status": lead.status,
            "created_at": lead.created_at.strftime("%Y-%m-%d %H:%M:%S")
            if lead.created_at
            else "",
        }
        for lead in leads
    ]

    df = pd.DataFrame(
        rows,
        columns=["id", "name", "email", "phone", "company", "status", "created_at"],
    )

    buffer = BytesIO()
    with pd.ExcelWriter(buffer, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name="Leads")
    buffer.seek(0)

    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=leadflow_leads.xlsx"},
    )


# DASHBOARD STATS — Actual statistics computed directly from SQLite/PostgreSQL
@app.get("/stats")
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    leads = (
        db.query(models.Lead)
        .filter(models.Lead.owner_id == current_user.id)
        .all()
    )
    total = len(leads)
    new_count = sum(1 for lead in leads if lead.status == "New")
    converted_count = sum(1 for lead in leads if lead.status == "Converted")
    pending_follow_ups = sum(
        1 for lead in leads if lead.follow_up_status in ("Pending", "Due")
    )
    conversion_rate = round((converted_count / total) * 100, 1) if total > 0 else 0.0

    # Monthly lead growth grouped by YYYY-MM then formatted nicely
    monthly_counts: dict[str, int] = defaultdict(int)
    for lead in leads:
        if lead.created_at:
            key = lead.created_at.strftime("%Y-%m")
            monthly_counts[key] += 1

    monthly_growth = []
    for key in sorted(monthly_counts.keys()):
        label = datetime.strptime(key, "%Y-%m").strftime("%b %Y")
        monthly_growth.append({"month": label, "count": monthly_counts[key]})

    # Status distribution in fixed order
    status_order = ["New", "Contacted", "Interested", "Converted", "Lost"]
    status_distribution = [
        {
            "status": status_name,
            "count": sum(1 for lead in leads if lead.status == status_name),
        }
        for status_name in status_order
    ]

    return {
        "total_leads": total,
        "new_leads": new_count,
        "converted_leads": converted_count,
        "pending_follow_ups": pending_follow_ups,
        "conversion_rate": conversion_rate,
        "monthly_growth": monthly_growth,
        "status_distribution": status_distribution,
    }


# 1. CREATE — Naya lead add karo
@app.post("/leads", response_model=LeadResponse, status_code=status.HTTP_201_CREATED)
def create_lead(
    lead: LeadCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    existing_lead = (
        db.query(models.Lead)
        .filter(
            models.Lead.owner_id == current_user.id,
            models.Lead.email == lead.email,
        )
        .first()
    )
    if existing_lead:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A lead with this email already exists",
        )

    data = lead.model_dump()
    data["owner_id"] = current_user.id
    data["follow_up_date"] = to_utc_naive(data.get("follow_up_date"))
    if data["follow_up_date"] and data.get("follow_up_status") == "None":
        data["follow_up_status"] = "Pending"

    new_lead = models.Lead(**data)
    db.add(new_lead)
    db.commit()
    db.refresh(new_lead)

    # 1. Telegram notification for new lead (sirf ek baar)
    if not new_lead.notified_new_lead:
        sent = send_telegram_message(
            f"🆕 New Lead Added\n"
            f"Name: {new_lead.name}\n"
            f"Company: {new_lead.company or '—'}\n"
            f"Email: {new_lead.email}"
        )
        if sent:
            new_lead.notified_new_lead = True
            db.commit()
            db.refresh(new_lead)

    return new_lead


# 2. READ ALL — Sabhi leads dekho (sirf current user ke)
@app.get("/leads", response_model=List[LeadResponse])
def get_leads(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return (
        db.query(models.Lead)
        .filter(models.Lead.owner_id == current_user.id)
        .order_by(models.Lead.id.desc())
        .all()
    )


# 3. READ ONE — Ek lead ko ID se dekho
@app.get("/leads/{id}", response_model=LeadResponse)
def get_lead(
    id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    lead = (
        db.query(models.Lead)
        .filter(models.Lead.id == id, models.Lead.owner_id == current_user.id)
        .first()
    )
    if not lead:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found",
        )
    return lead


# 4. UPDATE — Existing lead ko ID se update karo
@app.put("/leads/{id}", response_model=LeadResponse)
def update_lead(
    id: int,
    lead_data: LeadUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    lead = (
        db.query(models.Lead)
        .filter(models.Lead.id == id, models.Lead.owner_id == current_user.id)
        .first()
    )
    if not lead:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found",
        )

    updates = lead_data.model_dump(exclude_unset=True)
    if "follow_up_date" in updates:
        updates["follow_up_date"] = to_utc_naive(updates["follow_up_date"])

    if "email" in updates and updates["email"] != lead.email:
        duplicate = (
            db.query(models.Lead)
            .filter(
                models.Lead.owner_id == current_user.id,
                models.Lead.email == updates["email"],
                models.Lead.id != id,
            )
            .first()
        )
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Another lead with this email already exists",
            )

    for field, value in updates.items():
        setattr(lead, field, value)

    db.commit()
    db.refresh(lead)
    return lead


# 6. AI ANALYZE — Gemini API se customer requirements analyze karo aur save karo
@app.post("/leads/{id}/analyze", response_model=LeadResponse)
def analyze_lead(
    id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    lead = (
        db.query(models.Lead)
        .filter(models.Lead.id == id, models.Lead.owner_id == current_user.id)
        .first()
    )
    if not lead:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found",
        )

    if not lead.requirements or not lead.requirements.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please add customer requirements to this lead before analyzing.",
        )

    try:
        analysis = analyze_lead_requirements(
            name=lead.name,
            company=lead.company,
            requirements=lead.requirements.strip(),
        )
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(err),
        )
    except Exception as err:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini API error: {err}",
        )

    lead.ai_intent = analysis.intent
    lead.ai_priority = analysis.priority
    lead.ai_urgency = analysis.urgency
    lead.ai_next_action = analysis.recommended_next_action
    lead.ai_summary = analysis.summary

    # 2. Telegram notification for Hot lead (duplicate alert rokne ke liye flag check)
    if analysis.priority == "Hot" and not lead.notified_hot_lead:
        sent = send_telegram_message(
            f"🔥 Hot Lead Detected!\n"
            f"Name: {lead.name}\n"
            f"Company: {lead.company or '—'}\n"
            f"Intent: {analysis.intent}\n"
            f"Next Action: {analysis.recommended_next_action}"
        )
        if sent:
            lead.notified_hot_lead = True

    db.commit()
    db.refresh(lead)
    return lead


# 7. AI EMAIL GENERATOR — Gemini API se personalized email draft banao (send nahi karta)
@app.post("/leads/{id}/generate-email", response_model=GeneratedEmail)
def generate_email_for_lead(
    id: int,
    payload: EmailGenerateRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    lead = (
        db.query(models.Lead)
        .filter(models.Lead.id == id, models.Lead.owner_id == current_user.id)
        .first()
    )
    if not lead:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found",
        )

    try:
        return generate_lead_email(
            name=lead.name,
            company=lead.company,
            status=lead.status,
            requirements=lead.requirements,
            ai_summary=lead.ai_summary,
            email_type=payload.email_type,
        )
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(err),
        )
    except Exception as err:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini API error: {err}",
        )


# GMAIL OAUTH 2.0 — Connect, Callback, Status, Disconnect
@app.get("/gmail/status")
def gmail_status():
    return {"connected": is_gmail_connected()}


@app.get("/gmail/connect")
def gmail_connect():
    try:
        auth_url = create_auth_url()
        return {"auth_url": auth_url}
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(err),
        )


@app.get("/gmail/callback")
def gmail_callback(code: str, state: str):
    frontend_url = os.getenv("FRONTEND_URL", "http://localhost:3000")
    try:
        handle_oauth_callback(code=code, state=state)
        return RedirectResponse(url=f"{frontend_url}/?gmail=connected")
    except Exception:
        return RedirectResponse(url=f"{frontend_url}/?gmail=error")


@app.post("/gmail/disconnect")
def gmail_disconnect():
    disconnect_gmail()
    return {"connected": False, "message": "Gmail account disconnected"}


# GMAIL DRAFT — Save approved AI draft in user's Gmail Drafts
@app.post("/leads/{id}/gmail/draft", response_model=LeadResponse)
def save_lead_gmail_draft(
    id: int,
    payload: GmailDraftRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    lead = (
        db.query(models.Lead)
        .filter(models.Lead.id == id, models.Lead.owner_id == current_user.id)
        .first()
    )
    if not lead:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found",
        )

    try:
        create_gmail_draft(
            to_email=lead.email,
            subject=payload.subject,
            body=payload.body,
        )
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(err),
        )
    except Exception as err:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gmail API error: {err}",
        )

    lead.email_status = "Draft Created"
    db.commit()
    db.refresh(lead)
    return lead


# GMAIL SEND — Send email ONLY after explicit user confirmation
@app.post("/leads/{id}/gmail/send", response_model=LeadResponse)
def send_lead_gmail_email(
    id: int,
    payload: GmailSendRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if not payload.confirmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User confirmation is required before sending an email.",
        )

    lead = (
        db.query(models.Lead)
        .filter(models.Lead.id == id, models.Lead.owner_id == current_user.id)
        .first()
    )
    if not lead:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found",
        )

    try:
        send_gmail_message(
            to_email=lead.email,
            subject=payload.subject,
            body=payload.body,
        )
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(err),
        )
    except Exception as err:
        lead.email_status = "Failed"
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gmail send error: {err}",
        )

    lead.email_status = "Sent"
    lead.last_emailed_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(lead)
    return lead


# RESEND — Status & Send Email (From, To, Cc, Bcc, Subject, Body)
@app.get("/resend/status")
def resend_status():
    return get_resend_config()


@app.post("/leads/{id}/resend/send", response_model=LeadResponse)
def send_lead_resend_email(
    id: int,
    payload: ResendSendRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if not payload.confirmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User confirmation is required before sending an email.",
        )

    lead = (
        db.query(models.Lead)
        .filter(models.Lead.id == id, models.Lead.owner_id == current_user.id)
        .first()
    )
    if not lead:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found",
        )

    try:
        send_email_via_resend(
            from_email=payload.from_email,
            to_emails=parse_email_list(payload.to),
            cc_emails=parse_email_list(payload.cc),
            bcc_emails=parse_email_list(payload.bcc),
            subject=payload.subject,
            body=payload.body,
        )
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(err),
        )
    except Exception as err:
        lead.email_status = "Failed"
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(err),
        )

    lead.email_status = "Sent"
    lead.last_emailed_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(lead)
    return lead


# GOOGLE SHEETS EXPORT — Export all leads to a selected spreadsheet
@app.post("/leads/export-sheets")
def export_leads_google_sheets(
    payload: SheetsExportRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    leads = (
        db.query(models.Lead)
        .filter(models.Lead.owner_id == current_user.id)
        .order_by(models.Lead.id.desc())
        .all()
    )
    try:
        return export_leads_to_sheet(payload.spreadsheet, leads)
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(err),
        )
    except Exception as err:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Google Sheets API error: {err}",
        )


# 5. DELETE — Existing lead ko ID se delete karo
@app.delete("/leads/{id}")
def delete_lead(
    id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    lead = (
        db.query(models.Lead)
        .filter(models.Lead.id == id, models.Lead.owner_id == current_user.id)
        .first()
    )
    if not lead:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found",
        )

    db.delete(lead)
    db.commit()
    return {"message": f"Lead with id {id} deleted successfully"}
