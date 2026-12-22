import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { api } from "../lib/api";
import { formatCurrency } from "../lib/format";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { year?: number | undefined } => ({
    year: search.year
      ? Number(search.year)
      : undefined,
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { year: searchYear } = Route.useSearch();
  const year = searchYear ?? new Date().getFullYear();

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
      <div className="text-slate-400">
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
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">
          {data.taxYear}
          {" "}
          1099 Income & Tax Overview
        </h1>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total Billed" value={formatCurrency(data.summary.totalBilledCents)} />
        <KpiCard label="Collected (1099 Gross)" value={formatCurrency(data.summary.totalCollectedCents)} />
        <KpiCard
          label="Tax Set-Aside Reserve"
          value={formatCurrency(data.summary.taxReserveCents)}
          accent="text-amber-400"
        />
        <KpiCard
          label="Safe to Spend (Net)"
          value={formatCurrency(data.summary.safeToSpendCents)}
          accent="text-emerald-400"
        />
      </div>

      {/* Monthly Cash Flow & Tax Set-Aside Chart */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <h2 className="mb-4 text-base font-semibold text-slate-200">Monthly Billed vs. Collected & Tax Reserve</h2>
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="month" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" tickFormatter={v => `$${v}`} />
              <Tooltip
                contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155" }}
                formatter={value => `$${Number(value ?? 0).toFixed(2)}`}
              />
              <Legend />
              <Bar dataKey="Billed" fill="#64748b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="SafeToSpend" stackId="collected" fill="#10b981" />
              <Bar dataKey="TaxReserve" stackId="collected" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* IRS Form 1040-ES Quarterly Buckets */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <h2 className="mb-4 text-base font-semibold text-slate-200">IRS 1040-ES Quarterly Estimated Tax Buckets</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.irsQuarters.map(q => (
            <div key={q.quarter} className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">{q.quarter}</div>
              <div className="mt-2 text-lg font-bold text-amber-400">{formatCurrency(q.taxReserveCents)}</div>
              <div className="mt-1 text-xs text-slate-400">
                Collected:
                {formatCurrency(q.collectedCents)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function KpiCard({ label, value, accent = "text-white" }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <div className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</div>
      <div className={`mt-2 text-2xl font-bold ${accent}`}>{value}</div>
    </div>
  );
}
