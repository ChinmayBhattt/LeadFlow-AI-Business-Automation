"use client";

import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { istInputToISO, toISTInputValue } from "@/lib/datetime";
import {
  LEAD_STATUSES,
  type FollowUpStatus,
  type Lead,
  type LeadPayload,
  type LeadStatus,
} from "@/types/lead";

interface LeadDialogProps {
  open: boolean;
  editingLead: Lead | null;
  onClose: () => void;
  onSave: (payload: LeadPayload, editingId?: number) => Promise<void>;
}

export function LeadDialog({
  open,
  editingLead,
  onClose,
  onSave,
}: LeadDialogProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState<LeadStatus>("New");
  const [followUpDate, setFollowUpDate] = useState("");
  const [requirements, setRequirements] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Jab dialog khule ya editingLead change ho, form values set karo
  useEffect(() => {
    if (editingLead) {
      setName(editingLead.name);
      setEmail(editingLead.email);
      setPhone(editingLead.phone ?? "");
      setCompany(editingLead.company ?? "");
      setStatus(editingLead.status);
      setFollowUpDate(toISTInputValue(editingLead.follow_up_date));
      setRequirements(editingLead.requirements ?? "");
    } else {
      setName("");
      setEmail("");
      setPhone("");
      setCompany("");
      setStatus("New");
      setFollowUpDate("");
      setRequirements("");
    }
    setError("");
  }, [editingLead, open]);

  if (!open) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    const isoFollowUp = istInputToISO(followUpDate);
    let followUpStatus: FollowUpStatus = "None";
    if (isoFollowUp) {
      const dateChanged =
        !editingLead ||
        toISTInputValue(editingLead.follow_up_date) !== followUpDate;
      followUpStatus = dateChanged
        ? "Pending"
        : editingLead.follow_up_status;
    }

    try {
      await onSave(
        {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          company: company.trim() || null,
          status,
          follow_up_date: isoFollowUp,
          follow_up_status: followUpStatus,
          requirements: requirements.trim() || null,
        },
        editingLead?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {editingLead ? "Edit Lead" : "Add Lead"}
            </h2>
            <p className="text-sm text-slate-500">
              {editingLead
                ? "Update the lead details below."
                : "Save a new lead to the database."}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              className="text-sm font-medium text-slate-700"
              htmlFor="lead-name"
            >
              Full Name
            </label>
            <Input
              id="lead-name"
              placeholder="e.g. Aarav Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label
              className="text-sm font-medium text-slate-700"
              htmlFor="lead-email"
            >
              Email
            </label>
            <Input
              id="lead-email"
              type="email"
              placeholder="e.g. aarav@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                className="text-sm font-medium text-slate-700"
                htmlFor="lead-phone"
              >
                Phone
              </label>
              <Input
                id="lead-phone"
                placeholder="Optional"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label
                className="text-sm font-medium text-slate-700"
                htmlFor="lead-company"
              >
                Company
              </label>
              <Input
                id="lead-company"
                placeholder="Optional"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              className="text-sm font-medium text-slate-700"
              htmlFor="lead-status"
            >
              Status
            </label>
            <select
              id="lead-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as LeadStatus)}
              className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
            >
              {LEAD_STATUSES.map((statusOption) => (
                <option key={statusOption} value={statusOption}>
                  {statusOption}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              className="text-sm font-medium text-slate-700"
              htmlFor="lead-followup"
            >
              Follow-up Date &amp; Time (IST)
            </label>
            <Input
              id="lead-followup"
              type="datetime-local"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label
              className="text-sm font-medium text-slate-700"
              htmlFor="lead-requirements"
            >
              Customer Requirements
            </label>
            <textarea
              id="lead-requirements"
              rows={3}
              placeholder="Describe what the customer needs (used by Gemini AI)..."
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              className="flex w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting
                ? "Saving..."
                : editingLead
                ? "Update Lead"
                : "Save Lead"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
