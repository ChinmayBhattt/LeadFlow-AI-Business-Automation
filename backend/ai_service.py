import json
import os

from dotenv import load_dotenv
from google import genai
from google.genai import types

from schemas import EmailType, GeneratedEmail, LeadAnalysis

# backend/.env file se environment variables load karo
load_dotenv()

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")


def analyze_lead_requirements(
    name: str,
    company: str | None,
    requirements: str,
) -> LeadAnalysis:
    """Google Gemini API ko call karke structured JSON analysis return karta hai."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or api_key == "your_gemini_api_key_here":
        raise ValueError(
            "GEMINI_API_KEY is not set. Add it to backend/.env before analyzing leads."
        )

    client = genai.Client(api_key=api_key)

    prompt = f"""
You are a helpful sales assistant for a B2B CRM called LeadFlow AI.
Analyze the following customer lead and their requirements.

Lead Name: {name}
Company: {company or "Unknown"}
Customer Requirements: {requirements}

Return a JSON object with:
- intent: short phrase describing what the customer wants
- priority: strictly one of "Hot", "Warm", or "Cold"
- urgency: estimated urgency (e.g., "High - Needs reply today", "Medium - This week", "Low - Exploring")
- recommended_next_action: one clear next step for the sales team
- summary: concise 1-2 sentence summary
"""

    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=LeadAnalysis,
        ),
    )

    if not response.text:
        raise RuntimeError("Gemini returned an empty response.")

    # Pydantic se strict validation
    raw_data = json.loads(response.text)
    return LeadAnalysis.model_validate(raw_data)


def generate_lead_email(
    name: str,
    company: str | None,
    status: str,
    requirements: str | None,
    ai_summary: str | None,
    email_type: EmailType,
) -> GeneratedEmail:
    """Existing Gemini API se personalized business email draft generate karta hai."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or api_key == "your_gemini_api_key_here":
        raise ValueError(
            "GEMINI_API_KEY is not set. Add it to backend/.env before generating emails."
        )

    client = genai.Client(api_key=api_key)

    prompt = f"""
You are a professional B2B sales writer for LeadFlow AI.
Write a clear, polite, concise {email_type} email for this customer lead.

Lead Name: {name}
Company: {company or "their company"}
Current Status: {status}
Customer Requirements: {requirements or "Not specified yet"}
AI Summary (if available): {ai_summary or "Not analyzed yet"}
Email Type: {email_type}

Return a JSON object with:
- subject: clear, relevant email subject line
- introduction: personalized 1-2 sentence greeting referencing the lead/company
- message: main {email_type.lower()} message tailored to the customer's requirements
- closing: professional sign-off with a simple call-to-action (no placeholder brackets like [Your Name])
"""

    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=GeneratedEmail,
        ),
    )

    if not response.text:
        raise RuntimeError("Gemini returned an empty response.")

    raw_data = json.loads(response.text)
    return GeneratedEmail.model_validate(raw_data)
