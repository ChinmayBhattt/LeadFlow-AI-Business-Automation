import { Users, UserPlus, CheckCircle2, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Lead } from "@/types/lead";

interface StatsCardsProps {
  leads: Lead[];
}

export function StatsCards({ leads }: StatsCardsProps) {
  const totalLeads = leads.length;
  const newLeads = leads.filter((lead) => lead.status === "New").length;
  const convertedLeads = leads.filter(
    (lead) => lead.status === "Converted"
  ).length;
  const pendingFollowUps = leads.filter(
    (lead) => lead.status === "Contacted" || lead.status === "Interested"
  ).length;

  const stats = [
    {
      title: "Total Leads",
      value: totalLeads,
      description: "Saved in database",
      icon: Users,
    },
    {
      title: "New Leads",
      value: newLeads,
      description: "Waiting for contact",
      icon: UserPlus,
    },
    {
      title: "Converted Leads",
      value: convertedLeads,
      description: "Closed successfully",
      icon: CheckCircle2,
    },
    {
      title: "Pending Follow-ups",
      value: pendingFollowUps,
      description: "Contacted or interested",
      icon: Clock,
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map(({ title, value, description, icon: Icon }) => (
        <Card key={title}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              {title}
            </CardTitle>
            <Icon className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tracking-tight text-slate-900">
              {value}
            </div>
            <p className="mt-1 text-xs text-slate-500">{description}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
