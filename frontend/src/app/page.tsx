"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Plus, Upload, Download } from "lucide-react";
import { Sidebar, type NavSection } from "@/components/sidebar";
import { StatsCards } from "@/components/stats-cards";
import { LeadsTable } from "@/components/leads-table";
import { AnalyticsCharts } from "@/components/analytics-charts";
import { AuthCard } from "@/components/auth-card";
import { DueReminders } from "@/components/due-reminders";
import { EmailGeneratorDialog } from "@/components/email-generator-dialog";
import { GmailConnectCard } from "@/components/gmail-connect-card";
import { GoogleSheetsCard } from "@/components/google-sheets-card";
import { LeadAnalysisCard } from "@/components/lead-analysis-card";
import { LeadDialog } from "@/components/lead-dialog";
import { WebScraper } from "@/components/web-scraper";
import { Button } from "@/components/ui/button";
import {
  analyzeLead,
  clearToken,
  createLead,
  deleteLead,
  exportLeadsExcel,
  fetchCurrentUser,
  fetchDashboardStats,
  fetchLeads,
  getGmailStatus,
  getToken,
  importLeadsExcel,
  updateLead,
  type AuthUser,
  type DashboardStats,
} from "@/lib/api";
import type { Lead, LeadPayload, LeadStatus } from "@/types/lead";

export default function DashboardPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeSection, setActiveSection] = useState<NavSection>("Dashboard");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);

  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<number | null>(null);
  const [selectedAnalysisLead, setSelectedAnalysisLead] = useState<Lead | null>(
    null
  );
  const [emailTargetLead, setEmailTargetLead] = useState<Lead | null>(null);
  const [gmailConnected, setGmailConnected] = useState(false);
  const [notice, setNotice] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Pehle check karo ki valid JWT token saved hai ya nahi
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }

    fetchCurrentUser()
      .then((currentUser) => setUser(currentUser))
      .catch(() => {
        clearToken();
        setUser(null);
      })
      .finally(() => setAuthChecking(false));
  }, []);

  // Login hone ke baad leads + stats + Gmail status fetch karo
  useEffect(() => {
    if (!user) return;

    loadLeads();
    getGmailStatus()
      .then((res) => setGmailConnected(res.connected))
      .catch(() => {});

    const params = new URLSearchParams(window.location.search);
    const gmailParam = params.get("gmail");
    if (gmailParam === "connected") {
      setGmailConnected(true);
      setNotice("Gmail account connected successfully!");
      window.history.replaceState({}, "", window.location.pathname);
    } else if (gmailParam === "error") {
      setApiError("Failed to connect Gmail account. Please try again.");
      window.history.replaceState({}, "", window.location.pathname);
    }

    const timer = setInterval(() => {
      Promise.all([fetchLeads(), fetchDashboardStats()])
        .then(([leadsData, statsData]) => {
          setLeads(leadsData);
          setStats(statsData);
        })
        .catch(() => {});
    }, 60_000);
    return () => clearInterval(timer);
  }, [user]);

  function handleLogout() {
    clearToken();
    setUser(null);
    setLeads([]);
    setStats(null);
    setSelectedAnalysisLead(null);
    setEmailTargetLead(null);
    setApiError("");
    setNotice("");
  }

  async function refreshStats() {
    try {
      const data = await fetchDashboardStats();
      setStats(data);
    } catch {
      // Non-blocking: leads table still renders if stats fetch fails briefly
    }
  }

  async function loadLeads() {
    setLoading(true);
    setApiError("");
    try {
      const [leadsData, statsData] = await Promise.all([
        fetchLeads(),
        fetchDashboardStats(),
      ]);
      setLeads(leadsData);
      setStats(statsData);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : "Could not load leads from the backend."
      );
    } finally {
      setLoading(false);
    }
  }

  // Add ya Edit lead dono ek hi function se handle hote hain
  async function handleSaveLead(payload: LeadPayload, editingId?: number) {
    if (editingId) {
      const updated = await updateLead(editingId, payload);
      setLeads((prev) =>
        prev.map((lead) => (lead.id === editingId ? updated : lead))
      );
    } else {
      const created = await createLead(payload);
      setLeads((prev) => [created, ...prev]);
    }
    await refreshStats();
  }

  // Sirf status update karne ke liye PUT /leads/{id}
  async function handleStatusChange(id: number, newStatus: LeadStatus) {
    setApiError("");
    try {
      const updated = await updateLead(id, { status: newStatus });
      setLeads((prev) =>
        prev.map((lead) => (lead.id === id ? updated : lead))
      );
      await refreshStats();
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : "Failed to update lead status."
      );
    }
  }

  // Mark follow-up reminder as Completed
  async function handleCompleteFollowUp(id: number) {
    setApiError("");
    try {
      const updated = await updateLead(id, { follow_up_status: "Completed" });
      setLeads((prev) =>
        prev.map((lead) => (lead.id === id ? updated : lead))
      );
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : "Failed to mark follow-up as completed."
      );
    }
  }

  // POST /leads/{id}/analyze — Gemini AI analysis run karo aur state update karo
  async function handleAnalyzeLead(lead: Lead) {
    setAnalyzingId(lead.id);
    setApiError("");
    setNotice("");

    try {
      const updated = await analyzeLead(lead.id);
      setLeads((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSelectedAnalysisLead(updated);
      setNotice(`AI analysis saved for ${updated.name} (${updated.ai_priority}).`);
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : "Failed to analyze lead."
      );
    } finally {
      setAnalyzingId(null);
    }
  }

  // DELETE /leads/{id}
  async function handleDeleteLead(id: number) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this lead?"
    );
    if (!confirmed) return;

    setApiError("");
    try {
      await deleteLead(id);
      setLeads((prev) => prev.filter((lead) => lead.id !== id));
      await refreshStats();
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : "Failed to delete lead."
      );
    }
  }

  function openAddDialog() {
    setEditingLead(null);
    setIsDialogOpen(true);
  }

  function openEditDialog(lead: Lead) {
    setEditingLead(lead);
    setIsDialogOpen(true);
  }

  // Excel file select hone par POST /leads/import call karo
  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setApiError("");
    setNotice("");

    try {
      const summary = await importLeadsExcel(file);
      setNotice(
        `Imported ${summary.added} lead(s). Skipped ${summary.skipped_duplicates} duplicate(s) and ${summary.skipped_invalid} invalid row(s).`
      );
      await loadLeads();
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : "Failed to import Excel file."
      );
    } finally {
      setImporting(false);
      // Same file dobara select kar sakein isliye input reset karo
      event.target.value = "";
    }
  }

  // Export button click par GET /leads/export call karke file download karo
  async function handleExportExcel() {
    setExporting(true);
    setApiError("");
    try {
      await exportLeadsExcel();
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : "Failed to export Excel file."
      );
    } finally {
      setExporting(false);
    }
  }

  // Search filter (name, email, company, status)
  const filteredLeads = leads.filter((lead) => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return true;
    return (
      lead.name.toLowerCase().includes(query) ||
      lead.email.toLowerCase().includes(query) ||
      (lead.company ?? "").toLowerCase().includes(query) ||
      lead.status.toLowerCase().includes(query)
    );
  });

  if (authChecking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Checking session...
      </main>
    );
  }

  if (!user) {
    return <AuthCard onAuthenticated={(loggedInUser) => setUser(loggedInUser)} />;
  }

  return (
    <div className="flex min-h-screen bg-white">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        user={user}
        onLogout={handleLogout}
      />

      <main className="flex-1 bg-slate-50/50">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-8">
          <h1 className="text-lg font-semibold tracking-tight text-slate-900">
            {activeSection}
          </h1>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImportFile}
              className="hidden"
            />
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
            >
              <Upload className="h-4 w-4" />
              {importing ? "Importing..." : "Import Excel"}
            </Button>
            <Button
              variant="outline"
              onClick={handleExportExcel}
              disabled={exporting}
            >
              <Download className="h-4 w-4" />
              {exporting ? "Exporting..." : "Export Excel"}
            </Button>
            <Button onClick={openAddDialog}>
              <Plus className="h-4 w-4" />
              Add Lead
            </Button>
          </div>
        </header>

        <div className="mx-auto max-w-7xl space-y-6 p-6 lg:p-8">
          {notice && (
            <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <span>{notice}</span>
              <button
                onClick={() => setNotice("")}
                className="text-xs font-medium underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {apiError && (
            <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <span>{apiError}</span>
              <Button variant="outline" size="sm" onClick={loadLeads}>
                Retry
              </Button>
            </div>
          )}

          {activeSection === "Dashboard" && (
            <>
              <DueReminders
                leads={leads}
                onComplete={handleCompleteFollowUp}
              />
              <StatsCards leads={leads} />
              <AnalyticsCharts stats={stats} />
              {selectedAnalysisLead && (
                <LeadAnalysisCard
                  lead={selectedAnalysisLead}
                  onClose={() => setSelectedAnalysisLead(null)}
                />
              )}
              <LeadsTable
                leads={filteredLeads}
                loading={loading}
                analyzingId={analyzingId}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onEdit={openEditDialog}
                onDelete={handleDeleteLead}
                onStatusChange={handleStatusChange}
                onAnalyze={handleAnalyzeLead}
                onViewAnalysis={setSelectedAnalysisLead}
                onGenerateEmail={setEmailTargetLead}
              />
            </>
          )}

          {activeSection === "Leads" && (
            <>
              {selectedAnalysisLead && (
                <LeadAnalysisCard
                  lead={selectedAnalysisLead}
                  onClose={() => setSelectedAnalysisLead(null)}
                />
              )}
              <LeadsTable
                leads={filteredLeads}
                loading={loading}
                analyzingId={analyzingId}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onEdit={openEditDialog}
                onDelete={handleDeleteLead}
                onStatusChange={handleStatusChange}
                onAnalyze={handleAnalyzeLead}
                onViewAnalysis={setSelectedAnalysisLead}
                onGenerateEmail={setEmailTargetLead}
              />
            </>
          )}

          {activeSection === "Automation" && (
            <WebScraper onLeadSaved={loadLeads} />
          )}

          {activeSection === "Settings" && (
            <div className="space-y-6">
              <GmailConnectCard
                connected={gmailConnected}
                onStatusChange={setGmailConnected}
              />
              <GoogleSheetsCard googleConnected={gmailConnected} />
            </div>
          )}
        </div>
      </main>

      <LeadDialog
        open={isDialogOpen}
        editingLead={editingLead}
        onClose={() => setIsDialogOpen(false)}
        onSave={handleSaveLead}
      />

      <EmailGeneratorDialog
        lead={emailTargetLead}
        gmailConnected={gmailConnected}
        onClose={() => setEmailTargetLead(null)}
        onLeadUpdated={(updated) => {
          setLeads((prev) =>
            prev.map((lead) => (lead.id === updated.id ? updated : lead))
          );
          setEmailTargetLead(updated);
        }}
      />
    </div>
  );
}
