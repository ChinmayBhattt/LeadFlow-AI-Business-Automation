"use client";

import { useState, type FormEvent } from "react";
import { FileSpreadsheet, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { exportLeadsToGoogleSheets } from "@/lib/api";

interface GoogleSheetsCardProps {
  googleConnected: boolean;
}

export function GoogleSheetsCard({ googleConnected }: GoogleSheetsCardProps) {
  const [spreadsheet, setSpreadsheet] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleExport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const result = await exportLeadsToGoogleSheets(spreadsheet.trim());
      setSuccess(result.message);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to export leads to Google Sheets."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-slate-500" />
          <CardTitle className="text-base">Google Sheets Export</CardTitle>
        </div>
        <CardDescription>
          Paste a Google Spreadsheet URL or ID to export all leads from SQLite.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!googleConnected && (
          <p className="text-xs text-slate-500">
            Connect your Google account above first (disconnect &amp; reconnect
            if you connected before Sheets permission was added).
          </p>
        )}

        <form onSubmit={handleExport} className="flex flex-col gap-3 sm:flex-row">
          <Input
            placeholder="https://docs.google.com/spreadsheets/d/..."
            value={spreadsheet}
            onChange={(e) => setSpreadsheet(e.target.value)}
            required
          />
          <Button
            type="submit"
            disabled={!googleConnected || loading}
            className="shrink-0"
          >
            <Upload className="h-4 w-4" />
            {loading ? "Exporting..." : "Export to Sheets"}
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
      </CardContent>
    </Card>
  );
}
