"use client";

import { useState, type FormEvent } from "react";
import { Globe, Save, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createLead, scrapeWebsite, type ScrapedInfo } from "@/lib/api";

interface WebScraperProps {
  onLeadSaved: () => Promise<void>;
}

export function WebScraper({ onLeadSaved }: WebScraperProps) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [result, setResult] = useState<ScrapedInfo | null>(null);

  // Editable fields before saving to DB
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  async function handleScrape(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");
    setResult(null);

    try {
      const data = await scrapeWebsite(url.trim());
      setResult(data);
      setName(data.company_name || "");
      setCompany(data.company_name || "");
      setEmail(data.email || "");
      setPhone(data.phone || "");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to scrape website."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveLead() {
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await createLead({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        company: company.trim() || null,
        status: "New",
      });
      setSuccess("Lead saved to database successfully!");
      await onLeadSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save lead.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-slate-500" />
          <CardTitle className="text-base">Website Lead Extractor</CardTitle>
        </div>
        <CardDescription>
          Enter a permitted public business website URL (static HTML) to extract
          basic contact details.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        <form onSubmit={handleScrape} className="flex flex-col gap-3 sm:flex-row">
          <Input
            type="url"
            placeholder="https://example.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
          />
          <Button type="submit" disabled={loading} className="shrink-0">
            <Search className="h-4 w-4" />
            {loading ? "Extracting..." : "Extract Info"}
          </Button>
        </form>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            {success}
          </div>
        )}

        {result && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Website Title
              </p>
              <p className="text-sm font-medium text-slate-900">
                {result.title || "Not found"}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Website Description
              </p>
              <p className="text-sm text-slate-600">
                {result.description || "Not found"}
              </p>
            </div>

            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600" htmlFor="scrape-name">
                  Lead Name
                </label>
                <Input
                  id="scrape-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Required"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600" htmlFor="scrape-company">
                  Company Name
                </label>
                <Input
                  id="scrape-company"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600" htmlFor="scrape-email">
                  Business Email
                </label>
                <Input
                  id="scrape-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Not found — enter manually"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600" htmlFor="scrape-phone">
                  Business Phone
                </label>
                <Input
                  id="scrape-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Optional"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={handleSaveLead} disabled={saving || !name.trim() || !email.trim()}>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Lead"}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
