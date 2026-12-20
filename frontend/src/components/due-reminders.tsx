import { Bell, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatIST } from "@/lib/datetime";
import type { Lead } from "@/types/lead";

interface DueRemindersProps {
  leads: Lead[];
  onComplete: (id: number) => void;
}

export function DueReminders({ leads, onComplete }: DueRemindersProps) {
  const dueLeads = leads.filter((lead) => lead.follow_up_status === "Due");

  if (dueLeads.length === 0) return null;

  return (
    <Card className="border-amber-200 bg-amber-50/50">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-amber-600" />
          <CardTitle className="text-base text-amber-900">
            Due Follow-ups ({dueLeads.length})
          </CardTitle>
        </div>
        <CardDescription className="text-amber-800/80">
          Reminders checked every minute (shown in Asia/Kolkata IST).
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-2">
        {dueLeads.map((lead) => (
          <div
            key={lead.id}
            className="flex flex-col justify-between gap-3 rounded-lg border border-amber-200 bg-white px-4 py-3 sm:flex-row sm:items-center"
          >
            <div>
              <p className="text-sm font-medium text-slate-900">
                {lead.name}
                {lead.company ? ` — ${lead.company}` : ""}
              </p>
              <p className="text-xs text-slate-500">
                Due: {formatIST(lead.follow_up_date)} IST • {lead.email}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onComplete(lead.id)}
              className="shrink-0"
            >
              <Check className="h-3.5 w-3.5" />
              Mark Completed
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
