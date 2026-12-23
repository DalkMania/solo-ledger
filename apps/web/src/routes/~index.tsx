import { createFileRoute } from "@tanstack/react-router";
import { CalendarClock, DollarSign, Landmark, Receipt, ShieldCheck } from "lucide-react";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/lib/format";
import { useInvoicesQuery, useStatsQuery } from "@/lib/queries";

const DEFAULT_TAX_YEAR = new Date().getFullYear();
const TAX_YEAR_OPTIONS = [DEFAULT_TAX_YEAR - 1, DEFAULT_TAX_YEAR, DEFAULT_TAX_YEAR + 1];

type IrsQuarterKey = "Q1" | "Q2" | "Q3" | "Q4";

const IRS_DEADLINES: Array<{
  quarter: IrsQuarterKey;
  periodLabel: string;
  month: number; // 1-indexed
  day: number;
  nextYear?: boolean;
}> = [
  {
    quarter: "Q1",
    periodLabel: "Jan 1 – Mar 31",
    month: 4,
    day: 15,
  },
  {
    quarter: "Q2",
    periodLabel: "Apr 1 – May 31",
    month: 6,
    day: 15,
  },
  {
    quarter: "Q3",
    periodLabel: "Jun 1 – Aug 31",
    month: 9,
    day: 15,
  },
  {
    quarter: "Q4",
    periodLabel: "Sep 1 – Dec 31",
    month: 1,
    day: 15,
    nextYear: true,
  },
];

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatMonthLabel(rawMonth: string): string {
  // Handles both "01".."12" and "2026-01".."2026-12"
  const monthPart = rawMonth.includes("-")
    ? rawMonth.split("-")[1]
    : rawMonth;
  const idx = Number(monthPart) - 1;
  return MONTH_NAMES[idx] ?? rawMonth;
}

function getNextIrsDeadline(taxYear: number) {
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  for (const item of IRS_DEADLINES) {
    const dueYear = item.nextYear
      ? taxYear + 1
      : taxYear;
    const dueUtc = Date.UTC(dueYear, item.month - 1, item.day);
    const diffDays = Math.ceil((dueUtc - todayUtc) / (1000 * 60 * 60 * 24));

    if (diffDays >= 0) {
      const dueDateLabel = new Date(dueUtc).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      });
      return { ...item, dueDateLabel, daysRemaining: diffDays };
    }
  }

  // Fallback to Q4 deadline of the selected taxYear
  const q4 = IRS_DEADLINES[3]!;
  const dueUtc = Date.UTC(taxYear + 1, q4.month - 1, q4.day);
  const dueDateLabel = new Date(dueUtc).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return { ...q4, dueDateLabel, daysRemaining: null };
}

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { year?: number | undefined } => ({
    year: search.year
      ? Number(search.year)
      : undefined,
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const navigate = Route.useNavigate();
  const { year: searchYear } = Route.useSearch();
  const year = searchYear ?? DEFAULT_TAX_YEAR;

  const { data, isLoading } = useStatsQuery(year);
  const { data: invoices = [] } = useInvoicesQuery();

  const clientBreakdown = useMemo(() => {
    const totalsByClient = new Map<string, { name: string; collectedCents: number }>();

    for (const inv of invoices) {
      if (inv.status !== "paid" || !inv.paidDate?.startsWith(String(year))) {
        continue;
      }
      const existing = totalsByClient.get(inv.clientId);
      if (existing) {
        existing.collectedCents += inv.subtotalCents;
      }
      else {
        totalsByClient.set(inv.clientId, {
          name: inv.client.name,
          collectedCents: inv.subtotalCents,
        });
      }
    }

    return Array.from(totalsByClient.values()).sort((a, b) => b.collectedCents - a.collectedCents);
  }, [invoices, year]);

  if (isLoading || !data) {
    return (
      <div className="text-muted-foreground">
        Loading
        {year}
        {" "}
        1099 ledger...
      </div>
    );
  }

  const nextDeadline = getNextIrsDeadline(year);
  const activeQuarterBucket = data.irsQuarters.find(q => q.quarter === nextDeadline.quarter);

  const effectiveReserveRate
    = data.summary.totalCollectedCents > 0
      ? Math.round((data.summary.taxReserveCents / data.summary.totalCollectedCents) * 1000) / 10
      : 0;

  const chartData = data.monthly.map(m => ({
    month: formatMonthLabel(m.month),
    Billed: m.billedCents / 100,
    SafeToSpend: (m.collectedCents - m.taxReserveCents) / 100,
    TaxReserve: m.taxReserveCents / 100,
  }));

  return (
    <div className="space-y-8">
      {/* Header + Tax Year Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {data.taxYear}
            {" "}
            1099 Income &amp; Tax Overview
          </h1>
          <p className="text-sm text-muted-foreground">
            Cash-basis gross collections and IRS Form 1040-ES quarterly tax set-asides
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Tax Year</span>
          <Select
            value={String(year)}
            onValueChange={(nextYear) => {
              if (!nextYear)
                return;
              void navigate({
                search: {
                  year: Number(nextYear),
                },
              });
            }}
          >
            <SelectTrigger className="w-28 tabular-nums">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TAX_YEAR_OPTIONS.map(y => (
                <SelectItem key={y} value={String(y)} label={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* IRS 1040-ES Next-Deadline Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-5 py-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/15 text-amber-400">
            <CalendarClock className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-foreground">
                Next IRS 1040-ES Deadline:
                {" "}
                {nextDeadline.dueDateLabel}
              </span>
              <Badge variant="outline" className="border-amber-500/40 text-amber-300 tabular-nums">
                {nextDeadline.quarter}
                {" "}
                (
                {nextDeadline.periodLabel}
                )
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {nextDeadline.daysRemaining !== null
                ? `${nextDeadline.daysRemaining} ${
                  nextDeadline.daysRemaining === 1
                    ? "day"
                    : "days"
                } remaining for ${nextDeadline.quarter} estimated tax payment`
                : `Final ${year} estimated tax installment period`}
            </p>
          </div>
        </div>

        <div className="text-right tabular-nums">
          <div className="text-xs font-medium uppercase tracking-wider text-amber-300/80">
            {nextDeadline.quarter}
            {" "}
            Earmarked Reserve
          </div>
          <div className="text-xl font-bold text-amber-400">
            {formatCurrency(activeQuarterBucket?.taxReserveCents ?? 0)}
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total Billed"
          value={formatCurrency(data.summary.totalBilledCents)}
          sublabel="All non-void invoices issued"
          icon={<Receipt className="h-4 w-4 text-muted-foreground" />}
        />
        <KpiCard
          label="Collected (1099 Gross)"
          value={formatCurrency(data.summary.totalCollectedCents)}
          sublabel="Recognized by paid date"
          icon={<DollarSign className="h-4 w-4 text-muted-foreground" />}
        />
        <KpiCard
          label="Tax Set-Aside Reserve"
          value={formatCurrency(data.summary.taxReserveCents)}
          sublabel={
            effectiveReserveRate > 0
              ? `${effectiveReserveRate}% effective reserve rate`
              : "Earmarked for 1040-ES"
          }
          valueClassName="text-amber-400"
          icon={<Landmark className="h-4 w-4 text-amber-400" />}
        />
        <KpiCard
          label="Safe to Spend (Net)"
          value={formatCurrency(data.summary.safeToSpendCents)}
          sublabel="Collected minus tax reserve"
          valueClassName="text-emerald-400"
          icon={<ShieldCheck className="h-4 w-4 text-emerald-400" />}
        />
      </div>

      {/* Monthly Cash Flow & Tax Set-Aside Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Monthly Billed vs. Collected &amp; Tax Reserve</CardTitle>
          <CardDescription>Stacked collected bars split net take-home pay from your tax set-aside</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={v => `$${v}`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "0.5rem",
                  }}
                  formatter={value => `$${Number(value ?? 0).toFixed(2)}`}
                />
                <Legend />
                <Bar dataKey="Billed" fill="#64748b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="SafeToSpend" name="Safe to Spend" stackId="collected" fill="#10b981" />
                <Bar dataKey="TaxReserve" name="Tax Reserve" stackId="collected" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Bottom Grid: IRS Quarters + Client Revenue Breakdown */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* IRS Form 1040-ES Quarterly Buckets (2 cols) */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">IRS Form 1040-ES Quarterly Estimated Tax Buckets</CardTitle>
            <CardDescription>
              Grouped by official IRS estimated payment periods (Q1: Jan–Mar, Q2: Apr–May, Q3: Jun–Aug, Q4: Sep–Dec)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              {data.irsQuarters.map((q) => {
                const isNextQuarter = q.quarter === nextDeadline.quarter;

                return (
                  <div
                    key={q.quarter}
                    className={`rounded-lg border p-4 transition-colors ${
                      isNextQuarter ? "border-amber-500/40 bg-amber-500/5" : "bg-background/60"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className={isNextQuarter ? "border-amber-500/40 text-amber-300" : ""}>
                        {q.quarter}
                      </Badge>
                      {isNextQuarter && (
                        <span className="text-[11px] font-medium text-amber-400">Upcoming Due Date</span>
                      )}
                    </div>
                    <div className="mt-3 text-xl font-bold tabular-nums text-amber-400">
                      {formatCurrency(q.taxReserveCents)}
                    </div>
                    <div className="mt-1 text-xs tabular-nums text-muted-foreground">
                      Collected:
                      {" "}
                      {formatCurrency(q.collectedCents)}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Client Revenue Breakdown (1 col) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Client Revenue Breakdown</CardTitle>
            <CardDescription>
              Share of
              {data.taxYear}
              {" "}
              collected 1099 income by client
            </CardDescription>
          </CardHeader>
          <CardContent>
            {clientBreakdown.length === 0
              ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No paid invoices recorded for
                    {" "}
                    {data.taxYear}
                    {" "}
                    yet.
                  </p>
                )
              : (
                  <div className="space-y-4">
                    {clientBreakdown.map((client) => {
                      const sharePercent
                        = data.summary.totalCollectedCents > 0
                          ? Math.round((client.collectedCents / data.summary.totalCollectedCents) * 100)
                          : 0;

                      return (
                        <div key={client.name} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <span className="truncate font-medium">{client.name}</span>
                            <span className="ml-2 shrink-0 tabular-nums text-muted-foreground">
                              {formatCurrency(client.collectedCents)}
                              {" "}
                              (
                              {sharePercent}
                              %)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-emerald-500 transition-all"
                              style={{ width: `${sharePercent}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sublabel,
  valueClassName = "",
  icon,
}: {
  label: string;
  value: string;
  sublabel: string;
  valueClassName?: string;
  icon: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardDescription className="text-xs font-medium uppercase tracking-wider">{label}</CardDescription>
        {icon}
      </CardHeader>
      <CardContent>
        <div className={`text-2xl font-bold tabular-nums ${valueClassName}`}>{value}</div>
        <p className="mt-1 text-xs text-muted-foreground">{sublabel}</p>
      </CardContent>
    </Card>
  );
}
