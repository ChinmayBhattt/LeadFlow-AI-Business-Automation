import re

from googleapiclient.discovery import build

from gmail_service import get_google_credentials


def extract_spreadsheet_id(url_or_id: str) -> str:
    """Full Google Sheets URL ya direct Spreadsheet ID dono accept karta hai."""
    text = url_or_id.strip()
    match = re.search(r"/spreadsheets/d/([a-zA-Z0-9-_]+)", text)
    if match:
        return match.group(1)
    if re.fullmatch(r"[a-zA-Z0-9-_]{15,}", text):
        return text
    raise ValueError("Please enter a valid Google Spreadsheet URL or ID.")


def export_leads_to_sheet(spreadsheet_input: str, leads: list) -> dict:
    """All leads ko selected Google Sheet mein export karta hai."""
    spreadsheet_id = extract_spreadsheet_id(spreadsheet_input)
    creds = get_google_credentials()
    service = build("sheets", "v4", credentials=creds)

    values = [
        [
            "ID",
            "Name",
            "Email",
            "Phone",
            "Company",
            "Status",
            "AI Priority",
            "Email Status",
            "Follow-up (UTC)",
        ]
    ]

    for lead in leads:
        values.append(
            [
                lead.id,
                lead.name,
                lead.email,
                lead.phone or "",
                lead.company or "",
                lead.status,
                lead.ai_priority or "",
                lead.email_status or "Not Sent",
                lead.follow_up_date.strftime("%Y-%m-%d %H:%M")
                if lead.follow_up_date
                else "",
            ]
        )

    # Clear existing values first so deleted leads don't linger at the bottom
    service.spreadsheets().values().clear(
        spreadsheetId=spreadsheet_id,
        range="A:I",
    ).execute()

    service.spreadsheets().values().update(
        spreadsheetId=spreadsheet_id,
        range="A1",
        valueInputOption="RAW",
        body={"values": values},
    ).execute()

    return {
        "message": f"Exported {len(leads)} lead(s) to Google Sheets.",
        "spreadsheet_id": spreadsheet_id,
        "exported_count": len(leads),
    }
