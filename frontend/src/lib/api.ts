import type { Lead, LeadPayload } from "@/types/lead";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";
const TOKEN_KEY = "leadflow_token";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

function authHeaders(includeJson = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers["Content-Type"] = "application/json";
  }
  const token = getToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

// Helper: FastAPI error message nikal kar clear Error throw karta hai
async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      if (data?.detail) {
        message =
          typeof data.detail === "string"
            ? data.detail
            : "Please check your input values.";
      }
    } catch {
      // Response JSON na ho to default message use hoga
    }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

// AUTH APIs — Register, Login, Current User
export async function registerUser(
  name: string,
  email: string,
  password: string
): Promise<AuthResponse> {
  const response = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  return handleResponse<AuthResponse>(response);
}

export async function loginUser(
  email: string,
  password: string
): Promise<AuthResponse> {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return handleResponse<AuthResponse>(response);
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const response = await fetch(`${API_URL}/auth/me`, {
    headers: authHeaders(),
  });
  return handleResponse<AuthUser>(response);
}

// GET /leads — Sabhi leads database se fetch karo
export async function fetchLeads(): Promise<Lead[]> {
  const response = await fetch(`${API_URL}/leads`, {
    headers: authHeaders(),
  });
  return handleResponse<Lead[]>(response);
}

// POST /leads — Naya lead database mein add karo
export async function createLead(payload: LeadPayload): Promise<Lead> {
  const response = await fetch(`${API_URL}/leads`, {
    method: "POST",
    headers: authHeaders(true),
    body: JSON.stringify(payload),
  });
  return handleResponse<Lead>(response);
}

// PUT /leads/{id} — Existing lead ya sirf status update karo
export async function updateLead(
  id: number,
  payload: Partial<LeadPayload>
): Promise<Lead> {
  const response = await fetch(`${API_URL}/leads/${id}`, {
    method: "PUT",
    headers: authHeaders(true),
    body: JSON.stringify(payload),
  });
  return handleResponse<Lead>(response);
}

// DELETE /leads/{id} — Lead delete karo
export async function deleteLead(id: number): Promise<void> {
  const response = await fetch(`${API_URL}/leads/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  await handleResponse<{ message: string }>(response);
}

export interface ImportSummary {
  message: string;
  added: number;
  skipped_duplicates: number;
  skipped_invalid: number;
}

// POST /leads/import — Excel file upload karke leads import karo
export async function importLeadsExcel(file: File): Promise<ImportSummary> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_URL}/leads/import`, {
    method: "POST",
    headers: authHeaders(),
    body: formData,
  });
  return handleResponse<ImportSummary>(response);
}

// GET /leads/export — Sabhi leads ko .xlsx file ke roop mein download karo
export async function exportLeadsExcel(): Promise<void> {
  const response = await fetch(`${API_URL}/leads/export`, {
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error(`Export failed (${response.status})`);
  }

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "leadflow_leads.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export interface ScrapedInfo {
  url: string;
  company_name: string;
  email: string | null;
  phone: string | null;
  title: string;
  description: string;
}

// POST /scrape — Single website URL se public business info extract karo
export async function scrapeWebsite(url: string): Promise<ScrapedInfo> {
  const response = await fetch(`${API_URL}/scrape`, {
    method: "POST",
    headers: authHeaders(true),
    body: JSON.stringify({ url }),
  });
  return handleResponse<ScrapedInfo>(response);
}

// POST /leads/{id}/analyze — Gemini API se lead requirements analyze karo
export async function analyzeLead(id: number): Promise<Lead> {
  const response = await fetch(`${API_URL}/leads/${id}/analyze`, {
    method: "POST",
    headers: authHeaders(),
  });
  return handleResponse<Lead>(response);
}

export type EmailType = "Introduction" | "Follow-up" | "Business proposal";

export interface GeneratedEmail {
  subject: string;
  introduction: string;
  message: string;
  closing: string;
}

// POST /leads/{id}/generate-email — Gemini API se email draft generate karo
export async function generateLeadEmail(
  id: number,
  emailType: EmailType
): Promise<GeneratedEmail> {
  const response = await fetch(`${API_URL}/leads/${id}/generate-email`, {
    method: "POST",
    headers: authHeaders(true),
    body: JSON.stringify({ email_type: emailType }),
  });
  return handleResponse<GeneratedEmail>(response);
}

// GMAIL OAUTH & DRAFT/SEND APIs
export async function getGmailStatus(): Promise<{ connected: boolean }> {
  const response = await fetch(`${API_URL}/gmail/status`);
  return handleResponse<{ connected: boolean }>(response);
}

export async function getGmailConnectUrl(): Promise<{ auth_url: string }> {
  const response = await fetch(`${API_URL}/gmail/connect`);
  return handleResponse<{ auth_url: string }>(response);
}

export async function disconnectGmail(): Promise<{ connected: boolean }> {
  const response = await fetch(`${API_URL}/gmail/disconnect`, {
    method: "POST",
  });
  return handleResponse<{ connected: boolean }>(response);
}

export async function createGmailDraft(
  id: number,
  subject: string,
  body: string
): Promise<Lead> {
  const response = await fetch(`${API_URL}/leads/${id}/gmail/draft`, {
    method: "POST",
    headers: authHeaders(true),
    body: JSON.stringify({ subject, body }),
  });
  return handleResponse<Lead>(response);
}

export async function sendGmailEmail(
  id: number,
  subject: string,
  body: string,
  confirmed: boolean
): Promise<Lead> {
  const response = await fetch(`${API_URL}/leads/${id}/gmail/send`, {
    method: "POST",
    headers: authHeaders(true),
    body: JSON.stringify({ subject, body, confirmed }),
  });
  return handleResponse<Lead>(response);
}

// RESEND EMAIL APIs
export async function getResendStatus(): Promise<{
  configured: boolean;
  default_from: string;
}> {
  const response = await fetch(`${API_URL}/resend/status`);
  return handleResponse<{ configured: boolean; default_from: string }>(response);
}

export interface ResendEmailPayload {
  from_email: string;
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  body: string;
  confirmed: boolean;
}

export async function sendResendEmail(
  id: number,
  payload: ResendEmailPayload
): Promise<Lead> {
  const response = await fetch(`${API_URL}/leads/${id}/resend/send`, {
    method: "POST",
    headers: authHeaders(true),
    body: JSON.stringify(payload),
  });
  return handleResponse<Lead>(response);
}

// POST /leads/export-sheets — Export all leads to a selected Google Sheet
export async function exportLeadsToGoogleSheets(
  spreadsheet: string
): Promise<{ message: string; spreadsheet_id: string; exported_count: number }> {
  const response = await fetch(`${API_URL}/leads/export-sheets`, {
    method: "POST",
    headers: authHeaders(true),
    body: JSON.stringify({ spreadsheet }),
  });
  return handleResponse(response);
}

export interface DashboardStats {
  total_leads: number;
  new_leads: number;
  converted_leads: number;
  pending_follow_ups: number;
  conversion_rate: number;
  monthly_growth: { month: string; count: number }[];
  status_distribution: { status: string; count: number }[];
}

// GET /stats — Actual dashboard statistics from FastAPI SQLite/PostgreSQL
export async function fetchDashboardStats(): Promise<DashboardStats> {
  const response = await fetch(`${API_URL}/stats`, {
    headers: authHeaders(),
  });
  return handleResponse<DashboardStats>(response);
}
