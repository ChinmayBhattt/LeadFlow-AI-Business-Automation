"use client";

import { useEffect, useState } from "react";
import { Check, Copy, FileText, Mail, Send, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createGmailDraft,
  generateLeadEmail,
  getResendStatus,
  sendResendEmail,
  type EmailType,
} from "@/lib/api";
import type { Lead } from "@/types/lead";

const EMAIL_TYPES: EmailType[] = [
  "Introduction",
  "Follow-up",
  "Business proposal",
];

interface EmailGeneratorDialogProps {
  lead: Lead | null;
  gmailConnected: boolean;
  onClose: () => void;
  onLeadUpdated: (lead: Lead) => void;
}

export function EmailGeneratorDialog({
  lead,
  gmailConnected,
  onClose,
  onLeadUpdated,
}: EmailGeneratorDialogProps) {
  const [emailType, setEmailType] = useState<EmailType>("Introduction");
  const [fromEmail, setFromEmail] = useState("onboarding@resend.dev");
  const [toEmail, setToEmail] = useState("");
  const [ccEmail, setCcEmail] = useState("");
  const [bccEmail, setBccEmail] = useState("");
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  const [resendConfigured, setResendConfigured] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState<"draft" | "send" | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [copied, setCopied] = useState(false);

  // Naya lead open hone par Gmail-style compose fields reset karo
  useEffect(() => {
    if (!lead) return;
    setEmailType("Introduction");
    setToEmail(lead.email);
    setCcEmail("");
    setBccEmail("");
    setShowCc(false);
    setShowBcc(false);
    setSubject("");
    setBody("");
    setConfirmed(false);
    setError("");
    setSuccess("");
    setCopied(false);

    getResendStatus()
      .then((res) => {
        setResendConfigured(res.configured);
        if (res.default_from) setFromEmail(res.default_from);
      })
      .catch(() => {});
  }, [lead]);

  if (!lead) return null;

  async function handleGenerate() {
    if (!lead) return;
    setLoading(true);
    setError("");
    setSuccess("");
    setConfirmed(false);
    setCopied(false);

    try {
      const data = await generateLeadEmail(lead.id, emailType);
      setSubject(data.subject);
      setBody(`${data.introduction}\n\n${data.message}\n\n${data.closing}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate email."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    const headers = [
      `From: ${fromEmail}`,
      `To: ${toEmail}`,
      ccEmail.trim() ? `Cc: ${ccEmail.trim()}` : null,
      bccEmail.trim() ? `Bcc: ${bccEmail.trim()}` : null,
      `Subject: ${subject}`,
    ]
      .filter(Boolean)
      .join("\n");
    await navigator.clipboard.writeText(`${headers}\n\n${body}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleSaveDraft() {
    if (!lead) return;
    setSending("draft");
    setError("");
    setSuccess("");

    try {
      const updated = await createGmailDraft(lead.id, subject, body);
      onLeadUpdated(updated);
      setSuccess("Draft saved in your Gmail Drafts folder.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create Gmail draft."
      );
    } finally {
      setSending(null);
    }
  }

  async function handleSendEmail() {
    if (!lead || !confirmed) return;
    setSending("send");
    setError("");
    setSuccess("");

    try {
      const updated = await sendResendEmail(lead.id, {
        from_email: fromEmail.trim(),
        to: toEmail.trim(),
        cc: ccEmail.trim() || undefined,
        bcc: bccEmail.trim() || undefined,
        subject: subject.trim(),
        body,
        confirmed: true,
      });
      onLeadUpdated(updated);
      setConfirmed(false);
      setSuccess(`Email sent successfully to ${toEmail.trim()} via Resend!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send email.");
    } finally {
      setSending(null);
    }
  }

  const canSend =
    confirmed &&
    fromEmail.trim().length > 0 &&
    toEmail.trim().length > 0 &&
    subject.trim().length > 0 &&
    body.trim().length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-slate-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              New Message — {lead.name}
            </h2>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close email composer"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {/* AI Generator strip */}
          <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 sm:flex-row">
            <select
              aria-label="Email type"
              value={emailType}
              onChange={(e) => setEmailType(e.target.value as EmailType)}
              className="flex h-8 flex-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
            >
              {EMAIL_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>

            <Button size="sm" onClick={handleGenerate} disabled={loading}>
              <Sparkles className="h-3.5 w-3.5" />
              {loading ? "Generating..." : "Generate AI Draft"}
            </Button>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              {success}
            </div>
          )}

          {/* Gmail-like Compose Fields */}
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {/* From */}
            <div className="flex items-center gap-3 px-3 py-1.5">
              <label
                htmlFor="email-from"
                className="w-14 shrink-0 text-xs font-medium text-slate-500"
              >
                From
              </label>
              <Input
                id="email-from"
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
                placeholder="onboarding@resend.dev"
                className="h-8 border-0 px-0 shadow-none focus-visible:ring-0"
              />
            </div>

            {/* To + Cc/Bcc toggles */}
            <div className="flex items-center gap-3 px-3 py-1.5">
              <label
                htmlFor="email-to"
                className="w-14 shrink-0 text-xs font-medium text-slate-500"
              >
                To
              </label>
              <Input
                id="email-to"
                value={toEmail}
                onChange={(e) => setToEmail(e.target.value)}
                placeholder="recipient@example.com (comma separated)"
                className="h-8 flex-1 border-0 px-0 shadow-none focus-visible:ring-0"
              />
              <div className="flex shrink-0 items-center gap-2 text-xs text-slate-500">
                {!showCc && (
                  <button
                    type="button"
                    onClick={() => setShowCc(true)}
                    className="hover:text-slate-900 hover:underline"
                  >
                    Cc
                  </button>
                )}
                {!showBcc && (
                  <button
                    type="button"
                    onClick={() => setShowBcc(true)}
                    className="hover:text-slate-900 hover:underline"
                  >
                    Bcc
                  </button>
                )}
              </div>
            </div>

            {/* Cc */}
            {showCc && (
              <div className="flex items-center gap-3 px-3 py-1.5">
                <label
                  htmlFor="email-cc"
                  className="w-14 shrink-0 text-xs font-medium text-slate-500"
                >
                  Cc
                </label>
                <Input
                  id="email-cc"
                  value={ccEmail}
                  onChange={(e) => setCcEmail(e.target.value)}
                  placeholder="cc1@example.com, cc2@example.com"
                  className="h-8 border-0 px-0 shadow-none focus-visible:ring-0"
                />
              </div>
            )}

            {/* Bcc */}
            {showBcc && (
              <div className="flex items-center gap-3 px-3 py-1.5">
                <label
                  htmlFor="email-bcc"
                  className="w-14 shrink-0 text-xs font-medium text-slate-500"
                >
                  Bcc
                </label>
                <Input
                  id="email-bcc"
                  value={bccEmail}
                  onChange={(e) => setBccEmail(e.target.value)}
                  placeholder="bcc@example.com"
                  className="h-8 border-0 px-0 shadow-none focus-visible:ring-0"
                />
              </div>
            )}

            {/* Subject */}
            <div className="flex items-center gap-3 px-3 py-1.5">
              <label
                htmlFor="email-subject"
                className="w-14 shrink-0 text-xs font-medium text-slate-500"
              >
                Subject
              </label>
              <Input
                id="email-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Enter email subject..."
                className="h-8 border-0 px-0 shadow-none focus-visible:ring-0"
              />
            </div>

            {/* Message Body */}
            <div className="p-3">
              <textarea
                id="email-body"
                rows={8}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your email or click 'Generate AI Draft' above..."
                className="w-full resize-none bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Explicit confirmation before sending via Resend */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>
                I have reviewed this email and confirm sending it via{" "}
                <strong className="text-slate-900">Resend</strong> to{" "}
                <strong className="text-slate-900">
                  {toEmail || lead.email}
                </strong>
                .
              </span>
            </label>
            {!resendConfigured && (
              <p className="mt-1.5 text-[11px] text-amber-700">
                Tip: Add <code>RESEND_API_KEY</code> in{" "}
                <code>backend/.env</code> to enable sending.
              </p>
            )}
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-5 py-3">
          <Button variant="outline" size="sm" onClick={handleCopy}>
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </Button>

          <div className="flex items-center gap-2">
            {gmailConnected && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleSaveDraft}
                disabled={sending !== null || !subject.trim() || !body.trim()}
              >
                <FileText className="h-3.5 w-3.5" />
                {sending === "draft" ? "Saving..." : "Gmail Draft"}
              </Button>
            )}
            <Button
              size="sm"
              onClick={handleSendEmail}
              disabled={!canSend || sending !== null}
            >
              <Send className="h-3.5 w-3.5" />
              {sending === "send" ? "Sending..." : "Send Email"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
