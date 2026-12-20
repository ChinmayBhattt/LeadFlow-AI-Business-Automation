from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

# Allowed lead statuses
LeadStatus = Literal["New", "Contacted", "Interested", "Converted", "Lost"]
FollowUpStatus = Literal["None", "Pending", "Due", "Completed"]
LeadPriority = Literal["Hot", "Warm", "Cold"]
EmailType = Literal["Introduction", "Follow-up", "Business proposal"]
EmailSendStatus = Literal["Not Sent", "Draft Created", "Sent", "Failed"]


class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=6, max_length=128)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        email = value.strip().lower()
        if "@" not in email or "." not in email.split("@")[-1]:
            raise ValueError("Please provide a valid email address")
        return email


class UserLogin(BaseModel):
    email: str
    password: str

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class UserResponse(BaseModel):
    id: int
    name: str
    email: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class EmailGenerateRequest(BaseModel):
    email_type: EmailType = "Introduction"


class GmailDraftRequest(BaseModel):
    subject: str = Field(..., min_length=1, max_length=200)
    body: str = Field(..., min_length=1, max_length=5000)


class GmailSendRequest(BaseModel):
    subject: str = Field(..., min_length=1, max_length=200)
    body: str = Field(..., min_length=1, max_length=5000)
    confirmed: bool = False


class ResendSendRequest(BaseModel):
    from_email: str = Field(..., min_length=3, max_length=200)
    to: str = Field(..., min_length=3, max_length=500)
    cc: Optional[str] = Field(default=None, max_length=500)
    bcc: Optional[str] = Field(default=None, max_length=500)
    subject: str = Field(..., min_length=1, max_length=200)
    body: str = Field(..., min_length=1, max_length=5000)
    confirmed: bool = False


class SheetsExportRequest(BaseModel):
    spreadsheet: str = Field(..., min_length=10, max_length=300)


class GeneratedEmail(BaseModel):
    """Gemini API se aane wale generated email ka structured JSON schema."""
    subject: str = Field(..., min_length=3, max_length=200)
    introduction: str = Field(..., min_length=5, max_length=600)
    message: str = Field(..., min_length=10, max_length=1500)
    closing: str = Field(..., min_length=5, max_length=400)


class LeadAnalysis(BaseModel):
    """Gemini API se aane wale structured JSON output ka validation schema."""
    intent: str = Field(..., min_length=2, max_length=200)
    priority: LeadPriority
    urgency: str = Field(..., min_length=2, max_length=100)
    recommended_next_action: str = Field(..., min_length=2, max_length=300)
    summary: str = Field(..., min_length=5, max_length=500)


class LeadBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    phone: Optional[str] = Field(default=None, max_length=20)
    company: Optional[str] = Field(default=None, max_length=100)
    status: LeadStatus = "New"
    follow_up_date: Optional[datetime] = None
    follow_up_status: FollowUpStatus = "None"
    requirements: Optional[str] = Field(default=None, max_length=2000)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        email = value.strip().lower()
        if "@" not in email or "." not in email.split("@")[-1]:
            raise ValueError("Please provide a valid email address")
        return email


class LeadCreate(LeadBase):
    """Frontend se naya lead banate time ye schema input validate karega."""
    pass


class LeadUpdate(BaseModel):
    """Lead update karte time sirf wahi fields bhej sakte ho jo change karni hain."""
    name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    email: Optional[str] = Field(default=None, min_length=5, max_length=150)
    phone: Optional[str] = Field(default=None, max_length=20)
    company: Optional[str] = Field(default=None, max_length=100)
    status: Optional[LeadStatus] = None
    follow_up_date: Optional[datetime] = None
    follow_up_status: Optional[FollowUpStatus] = None
    requirements: Optional[str] = Field(default=None, max_length=2000)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        email = value.strip().lower()
        if "@" not in email or "." not in email.split("@")[-1]:
            raise ValueError("Please provide a valid email address")
        return email


class LeadResponse(LeadBase):
    """Database se lead wapas bhejte time ye schema response format karega."""
    id: int
    ai_intent: Optional[str] = None
    ai_priority: Optional[LeadPriority] = None
    ai_urgency: Optional[str] = None
    ai_next_action: Optional[str] = None
    ai_summary: Optional[str] = None
    email_status: EmailSendStatus = "Not Sent"
    last_emailed_at: Optional[datetime] = None
    created_at: datetime

    # SQLAlchemy object ko directly JSON/Pydantic mein convert karne ke liye
    model_config = ConfigDict(from_attributes=True)
