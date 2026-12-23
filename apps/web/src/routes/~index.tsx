import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/format";

const DEFAULT_TAX_YEAR = new Date().getFullYear();
const TAX_YEAR_OPTIONS = [DEFAULT_TAX_YEAR - 1, DEFAULT_TAX_YEAR, DEFAULT_TAX_YEAR + 1];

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

  const { data, isLoading } = useQuery({
    queryKey: ["stats", year],
    queryFn: async () => {
      const res = await api.api.stats.$get({
        query: {
          year: String(year),
        },
      });
      if (!res.ok)
        throw new Error("Failed to load 1099 stats");
      return res.json();
    },
  });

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

  const chartData = data.monthly.map(m => ({
    month: m.month,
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
            <SelectTrigger className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TAX_YEAR_OPTIONS.map(y => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total Billed"
          value={formatCurrency(data.summary.totalBilledCents)}
          sublabel="All non-void invoices issued"
        />
        <KpiCard
          label="Collected (1099 Gross)"
          value={formatCurrency(data.summary.totalCollectedCents)}
          sublabel="Recognized by paid date"
        />
        <KpiCard
          label="Tax Set-Aside Reserve"
          value={formatCurrency(data.summary.taxReserveCents)}
          sublabel="Earmarked for 1040-ES"
          valueClassName="text-amber-400"
        />
        <KpiCard
          label="Safe to Spend (Net)"
          value={formatCurrency(data.summary.safeToSpendCents)}
          sublabel="Collected minus tax reserve"
          valueClassName="text-emerald-400"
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

      {/* IRS Form 1040-ES Quarterly Buckets */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">IRS Form 1040-ES Quarterly Estimated Tax Buckets</CardTitle>
          <CardDescription>
            Grouped by official IRS estimated payment periods (Q1: Jan–Mar, Q2: Apr–May, Q3: Jun–Aug, Q4: Sep–Dec)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.irsQuarters.map(q => (
              <div key={q.quarter} className="rounded-lg border bg-background/60 p-4">
                <div className="flex items-center justify-between">
                  <Badge variant="outline">{q.quarter}</Badge>
                </div>

                <div className="mt-3 text-xl font-bold text-amber-400">{formatCurrency(q.taxReserveCents)}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Collected:
                  {formatCurrency(q.collectedCents)}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sublabel,
  valueClassName = "",
}: {
  label: string;
  value: string;
  sublabel: string;
  valueClassName?: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription className="text-xs font-medium uppercase tracking-wider">{label}</CardDescription>
        <CardTitle className={`text-2xl font-bold ${valueClassName}`}>{value}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground">{sublabel}</p>
      </CardContent>
    </Card>
  );
}
