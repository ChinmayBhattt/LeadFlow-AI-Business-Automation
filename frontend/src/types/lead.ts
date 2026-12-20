export const LEAD_STATUSES = [
  "New",
  "Contacted",
  "Interested",
  "Converted",
  "Lost",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export type FollowUpStatus = "None" | "Pending" | "Due" | "Completed";

export type LeadPriority = "Hot" | "Warm" | "Cold";

export type EmailSendStatus = "Not Sent" | "Draft Created" | "Sent" | "Failed";

export interface Lead {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  status: LeadStatus;
  follow_up_date: string | null;
  follow_up_status: FollowUpStatus;
  requirements: string | null;
  ai_intent: string | null;
  ai_priority: LeadPriority | null;
  ai_urgency: string | null;
  ai_next_action: string | null;
  ai_summary: string | null;
  email_status: EmailSendStatus;
  last_emailed_at: string | null;
  created_at: string;
}

export interface LeadPayload {
  name: string;
  email: string;
  phone?: string | null;
  company?: string | null;
  status: LeadStatus;
  follow_up_date?: string | null;
  follow_up_status?: FollowUpStatus;
  requirements?: string | null;
}
