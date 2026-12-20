# LeadFlow AI — Business Lead Management & Automation

[![LeadFlow AI CI/CD](https://github.com/ChinmayBhattt/LeadFlow-AI-Business-Automation/actions/workflows/ci.yml/badge.svg)](https://github.com/ChinmayBhattt/LeadFlow-AI-Business-Automation/actions/workflows/ci.yml)

**LeadFlow AI** is a full-stack B2B lead management and business automation platform built with **Next.js, TypeScript, Tailwind CSS, FastAPI, SQLAlchemy, and Google Gemini AI**.

---

## Features

- **Multi-User Authentication** — User registration, login, `bcrypt` password hashing, JWT (`Bearer`) protection, and strict per-user lead isolation.
- **Lead Management (CRUD + Search)** — Add, edit, delete, search, and update lead statuses (`New`, `Contacted`, `Interested`, `Converted`, `Lost`).
- **Analytics Dashboard** — Live database stats with **Recharts** (`Monthly Lead Growth`, `Status Distribution`, `Conversion Rate`) and subtle **Framer Motion** animations.
- **Excel Automation** — Import `.xlsx/.xls` leads with **Pandas + OpenPyXL** (automatic duplicate email removal & Pydantic validation) and export all leads as Excel.
- **Website Lead Extractor** — Extract public company name, title, description, email, and phone from permitted static URLs with **Requests + BeautifulSoup** and SSRF protection (blocks localhost/private IPs).
- **Follow-up Reminders** — **APScheduler** background job checks pending reminders every minute and displays due alerts in `Asia/Kolkata (IST)`.
- **Google Gemini AI Integration**
  - **Analyze Lead**: Returns structured JSON (validated with Pydantic) for intent, priority (`Hot`, `Warm`, `Cold`), urgency, recommended next action, and summary.
  - **AI Email Generator**: Generates `Introduction`, `Follow-up`, and `Business proposal` drafts you can edit and copy.
- **Email Sending (Resend + Gmail OAuth 2.0)**
  - Gmail-style compose modal with **From, To, Cc, Bcc, Subject, and Body**.
  - Explicit user confirmation required before sending any email.
  - Supports **Resend API** for sending and **Google OAuth 2.0** for saving Gmail drafts.
- **Google Sheets Export** — Export all user leads directly to a selected Google Spreadsheet using the shared Google OAuth connection.
- **Telegram Bot Alerts** — Duplicate-safe notifications when a new lead is added, a `Hot` lead is detected, or a follow-up reminder is due.
- **Database & Migrations** — Works with **SQLite** locally and **PostgreSQL + Alembic** in production, with a migration script to preserve existing SQLite leads.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 15, React 19, TypeScript, Tailwind CSS v4, Shadcn-style UI, Lucide React, Recharts, Framer Motion |
| **Backend** | Python, FastAPI, Uvicorn, SQLAlchemy, Pydantic, APScheduler, Pandas, OpenPyXL, Requests, BeautifulSoup4 |
| **Database** | SQLite (local dev), PostgreSQL + Alembic (production) |
| **AI & APIs** | Google Gemini API (`google-genai`), Resend API, Gmail API, Google Sheets API, Telegram Bot API |
| **Auth & Security** | JWT (`PyJWT`), `bcrypt`, Google OAuth 2.0 (CSRF `state` check), SSRF URL validation |
| **CI/CD & Testing** | GitHub Actions, Pytest, TypeScript (`tsc --noEmit`), Next.js Production Build |

---

## Folder Structure

```text
LeadFlow-AI-Business-Automation/
├── .github/workflows/ci.yml       # GitHub Actions CI/CD pipeline
├── backend/
│   ├── alembic/                   # Alembic migration scripts
│   ├── tests/test_api.py          # Pytest API & multi-user isolation tests
│   ├── ai_service.py              # Gemini AI analysis & email generation
│   ├── auth.py                    # bcrypt hashing & JWT authentication
│   ├── database.py                # SQLAlchemy engine & session setup
│   ├── gmail_service.py           # Google OAuth 2.0 + Gmail draft/send
│   ├── main.py                    # FastAPI app & all API routes
│   ├── migrate_sqlite_to_pg.py    # Preserve SQLite leads -> PostgreSQL
│   ├── models.py                  # SQLAlchemy User & Lead models
│   ├── resend_service.py          # Resend email API helper
│   ├── scheduler.py               # APScheduler reminder checker (IST)
│   ├── schemas.py                 # Pydantic request/response schemas
│   ├── scraper.py                 # Safe static HTML scraper (SSRF protected)
│   ├── sheets_service.py          # Google Sheets export helper
│   ├── telegram_service.py        # Telegram Bot API notifications
│   ├── .env.example               # Backend environment variable template
│   └── requirements.txt           # Python dependencies
└── frontend/
    ├── src/app/
    │   ├── globals.css            # White minimal theme + Tailwind v4
    │   ├── layout.tsx             # Font, Open Graph, Twitter & SEO metadata
    │   ├── manifest.ts            # Web app manifest
    │   ├── page.tsx               # Main authenticated dashboard
    │   ├── robots.ts              # Generated /robots.txt
    │   └── sitemap.ts             # Generated /sitemap.xml
    ├── src/components/            # Small, reusable UI & feature components
    ├── src/lib/                   # API client, IST datetime helpers, utils
    ├── src/types/                 # Shared TypeScript interfaces
    └── package.json               # Frontend dependencies & scripts
```

---

## Local Setup

### 1. Clone the Repository

```bash
git clone https://github.com/ChinmayBhattt/LeadFlow-AI-Business-Automation.git
cd LeadFlow-AI-Business-Automation
```

### 2. Backend Setup (FastAPI)

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

For quick local development, set `DATABASE_URL=sqlite:///./leadflow.db` in `backend/.env`, add your API keys as needed, and run:

```bash
python3 -m uvicorn main:app --reload
```

- API Base URL: `http://127.0.0.1:8000`
- Swagger UI Docs: `http://127.0.0.1:8000/docs`

### 3. Frontend Setup (Next.js)

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

- Dashboard URL: `http://localhost:3000`

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | `sqlite:///./leadflow.db` (local) or PostgreSQL connection string |
| `JWT_SECRET_KEY` | Strong random secret key (32+ chars recommended) |
| `JWT_ALGORITHM` | Defaults to `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | JWT expiry duration (default `60`) |
| `GEMINI_API_KEY` | Google AI Studio API key for analysis & email generation |
| `GEMINI_MODEL` | Defaults to `gemini-2.5-flash` |
| `GOOGLE_CLIENT_ID` | Google Cloud OAuth 2.0 Client ID (Gmail & Sheets) |
| `GOOGLE_CLIENT_SECRET` | Google Cloud OAuth 2.0 Client Secret |
| `GOOGLE_REDIRECT_URI` | `http://127.0.0.1:8000/gmail/callback` |
| `FRONTEND_URL` | `http://localhost:3000` |
| `RESEND_API_KEY` | Resend API key from [resend.com](https://resend.com) |
| `RESEND_FROM_EMAIL` | Sender address (e.g. `onboarding@resend.dev` for testing) |
| `TELEGRAM_BOT_TOKEN` | Telegram bot token from `@BotFather` |
| `TELEGRAM_CHAT_ID` | Target Telegram chat ID from `getUpdates` |

### Frontend (`frontend/.env.local`)

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | FastAPI backend URL (`http://127.0.0.1:8000`) |
| `NEXT_PUBLIC_SITE_URL` | Public site URL used for SEO canonical/Open Graph metadata |

---

## Running Tests & Migrations

```bash
cd backend
source venv/bin/activate

# Run pytest suite (uses isolated temp SQLite DB)
python -m pytest -v

# Apply Alembic migrations (PostgreSQL)
alembic upgrade head

# Preserve existing SQLite leads into PostgreSQL
DATABASE_URL=postgresql://user:pass@localhost:5432/leadflow \
MIGRATION_OWNER_EMAIL=admin@leadflow.local \
MIGRATION_OWNER_PASSWORD=ChangeMe123! \
python migrate_sqlite_to_pg.py
```

---

## CI/CD Pipeline

Every push or pull request to `main` automatically runs [`.github/workflows/ci.yml`](.github/workflows/ci.yml):
1. **Backend job** — Installs dependencies, validates Python syntax (`py_compile`), and runs `pytest`.
2. **Frontend job** — Runs `npm ci`, TypeScript typecheck (`npx tsc --noEmit`), and Next.js production build (`npm run build`).

---

## Security Notes

- Never commit `.env`, `.db`, or `gmail_token.json` files (already ignored via `.gitignore`).
- Sending emails always requires explicit user confirmation on both frontend and backend.
- Web scraping validates URL schemes and blocks localhost/private/reserved IP addresses (SSRF protection).

---

## Author

Built by **Chinmay Bhatt** — [GitHub](https://github.com/ChinmayBhattt/LeadFlow-AI-Business-Automation)
