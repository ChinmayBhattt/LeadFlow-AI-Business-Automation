import { Mail, Pencil, Trash2, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatIST } from "@/lib/datetime";
import {
  LEAD_STATUSES,
  type FollowUpStatus,
  type Lead,
  type LeadPriority,
  type LeadStatus,
} from "@/types/lead";

interface LeadsTableProps {
  leads: Lead[];
  loading: boolean;
  analyzingId: number | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onEdit: (lead: Lead) => void;
  onDelete: (id: number) => void;
  onStatusChange: (id: number, status: LeadStatus) => void;
  onAnalyze: (lead: Lead) => void;
  onViewAnalysis: (lead: Lead) => void;
  onGenerateEmail: (lead: Lead) => void;
}

function getStatusClasses(status: LeadStatus) {
  switch (status) {
    case "New":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "Contacted":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "Interested":
      return "bg-purple-50 text-purple-700 border-purple-200";
    case "Converted":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Lost":
      return "bg-rose-50 text-rose-700 border-rose-200";
  }
}

function getFollowUpVariant(status: FollowUpStatus) {
  switch (status) {
    case "Pending":
      return "blue" as const;
    case "Due":
      return "amber" as const;
    case "Completed":
      return "green" as const;
    default:
      return "outline" as const;
  }
}

function getPriorityClasses(priority: LeadPriority) {
  switch (priority) {
    case "Hot":
      return "bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100";
    case "Warm":
      return "bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100";
    case "Cold":
      return "bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100";
  }
}

export function LeadsTable({
  leads,
  loading,
  analyzingId,
  searchQuery,
  onSearchChange,
  onEdit,
  onDelete,
  onStatusChange,
  onAnalyze,
  onViewAnalysis,
  onGenerateEmail,
}: LeadsTableProps) {
  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">Leads</CardTitle>
          <CardDescription>
            Live leads loaded from your FastAPI SQLite database.
          </CardDescription>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search leads..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9"
          />
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {loading ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Loading leads from database...
          </div>
        ) : leads.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            {searchQuery
              ? "No leads match your search."
              : "No leads yet. Click 'Add Lead' to create your first lead."}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-6 whitespace-nowrap">Lead</TableHead>
                <TableHead className="whitespace-nowrap">Contact</TableHead>
                <TableHead className="whitespace-nowrap">Follow-up (IST)</TableHead>
                <TableHead className="whitespace-nowrap">Priority</TableHead>
                <TableHead className="whitespace-nowrap">Status</TableHead>
                <TableHead className="pr-6 text-right whitespace-nowrap">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leads.map((lead) => (
                <TableRow key={lead.id}>
                  <TableCell className="pl-6 align-middle">
                    <div className="font-medium text-slate-900 whitespace-nowrap">
                      {lead.name}
                    </div>
                    <div className="text-xs text-slate-500 whitespace-nowrap">
                      {lead.company || "—"}
                    </div>
                  </TableCell>
                  <TableCell className="align-middle text-slate-500">
                    <div className="text-sm text-slate-700 whitespace-nowrap">
                      {lead.email}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span className="whitespace-nowrap">
                        {lead.phone || "—"}
                      </span>
                      {lead.email_status && lead.email_status !== "Not Sent" && (
                        <Badge
                          variant={
                            lead.email_status === "Sent"
                              ? "green"
                              : lead.email_status === "Draft Created"
                              ? "blue"
                              : "outline"
                          }
                        >
                          {lead.email_status}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="align-middle whitespace-nowrap">
                    {lead.follow_up_date ? (
                      <div className="flex flex-col items-start gap-1">
                        <span className="text-xs text-slate-700 whitespace-nowrap">
                          {formatIST(lead.follow_up_date)}
                        </span>
                        <Badge variant={getFollowUpVariant(lead.follow_up_status)}>
                          {lead.follow_up_status}
                        </Badge>
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="align-middle whitespace-nowrap">
                    {lead.ai_priority ? (
                      <button
                        type="button"
                        onClick={() => onViewAnalysis(lead)}
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${getPriorityClasses(
                          lead.ai_priority
                        )}`}
                      >
                        {lead.ai_priority}
                      </button>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="align-middle whitespace-nowrap">
                    <select
                      aria-label={`Update status for ${lead.name}`}
                      value={lead.status}
                      onChange={(e) =>
                        onStatusChange(lead.id, e.target.value as LeadStatus)
                      }
                      className={`h-8 rounded-full border px-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-slate-300 ${getStatusClasses(
                        lead.status
                      )}`}
                    >
                      {LEAD_STATUSES.map((statusOption) => (
                        <option key={statusOption} value={statusOption}>
                          {statusOption}
                        </option>
                      ))}
                    </select>
                  </TableCell>
                  <TableCell className="pr-6 text-right align-middle whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onAnalyze(lead)}
                        disabled={analyzingId === lead.id}
                        title="Analyze lead with Gemini AI"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {analyzingId === lead.id ? "..." : "Analyze"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onGenerateEmail(lead)}
                        title="Generate & send email"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Email
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onEdit(lead)}
                        aria-label={`Edit ${lead.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onDelete(lead.id)}
                        aria-label={`Delete ${lead.name}`}
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
