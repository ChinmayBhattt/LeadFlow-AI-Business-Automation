"use client";

import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DashboardStats } from "@/lib/api";

interface AnalyticsChartsProps {
  stats: DashboardStats | null;
}

const STATUS_COLORS: Record<string, string> = {
  New: "#3b82f6",
  Contacted: "#f59e0b",
  Interested: "#8b5cf6",
  Converted: "#10b981",
  Lost: "#f43f5e",
};

const cardAnimation = (delay: number) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.35, delay, ease: "easeOut" as const },
});

export function AnalyticsCharts({ stats }: AnalyticsChartsProps) {
  if (!stats) return null;

  const remaining = Math.max(stats.total_leads - stats.converted_leads, 0);
  const conversionData = [
    { name: "Converted", value: stats.converted_leads },
    { name: "Others", value: stats.total_leads === 0 ? 1 : remaining },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* 1. Monthly Lead Growth */}
      <motion.div {...cardAnimation(0)}>
        <Card className="h-full">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Monthly Lead Growth</CardTitle>
            <CardDescription>Leads added per month</CardDescription>
          </CardHeader>
          <CardContent className="h-56">
            {stats.monthly_growth.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.monthly_growth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    width={28}
                  />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#0f172a"
                    strokeWidth={2}
                    fill="#e2e8f0"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* 2. Lead Status Distribution */}
      <motion.div {...cardAnimation(0.08)}>
        <Card className="h-full">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Status Distribution</CardTitle>
            <CardDescription>Leads across pipeline stages</CardDescription>
          </CardHeader>
          <CardContent className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.status_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="status"
                  interval={0}
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  width={28}
                />
                <Tooltip />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {stats.status_distribution.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={STATUS_COLORS[entry.status] ?? "#0f172a"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </motion.div>

      {/* 3. Lead Conversion Rate */}
      <motion.div {...cardAnimation(0.16)}>
        <Card className="h-full">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Conversion Rate</CardTitle>
            <CardDescription>
              {stats.converted_leads} of {stats.total_leads} leads converted
            </CardDescription>
          </CardHeader>
          <CardContent className="relative flex h-56 items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={conversionData}
                  dataKey="value"
                  innerRadius={58}
                  outerRadius={80}
                  startAngle={90}
                  endAngle={-270}
                  stroke="none"
                >
                  <Cell fill="#10b981" />
                  <Cell fill="#e2e8f0" />
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-semibold tracking-tight text-slate-900">
                {stats.conversion_rate}%
              </span>
              <span className="text-xs text-slate-500">Converted</span>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
