import { createFileRoute } from "@tanstack/react-router";
import { DollarSign, Landmark, Receipt, ShieldCheck } from "lucide-react";
import { useMemo } from "react";

import type { ClientRevenueEntry } from "@/features/dashboard/client-revenue-card";

import { Container } from "@/components/layout/container";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClientRevenueCard } from "@/features/dashboard/client-revenue-card";
import { IrsDeadlineBanner } from "@/features/dashboard/irs-deadline-banner";
import { IrsQuartersCard } from "@/features/dashboard/irs-quarters-card";
import { KpiCard } from "@/features/dashboard/kpi-card";
import { MonthlyCashflowChart } from "@/features/dashboard/monthly-cashflow-chart";
import { formatCurrency } from "@/lib/format";
import { getNextIrsDeadline } from "@/lib/irs-deadlines";
import { invoicesQueryOptions, statsQueryOptions, useInvoicesQuery, useStatsQuery } from "@/lib/queries";

const DEFAULT_TAX_YEAR = new Date().getFullYear();
const TAX_YEAR_OPTIONS = [DEFAULT_TAX_YEAR - 1, DEFAULT_TAX_YEAR, DEFAULT_TAX_YEAR + 1];

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { year?: number | undefined } => ({
    year: search.year
      ? Number(search.year)
      : undefined,
  }),
  loaderDeps: ({ search: { year } }) => ({
    year: year ?? DEFAULT_TAX_YEAR,
  }),
  loader: ({ context, deps: { year } }) =>
    Promise.all([
      context.queryClient.query(statsQueryOptions(year)),
      context.queryClient.query(invoicesQueryOptions()),
    ]),
  head: ({ loaderData }) => ({
    meta: [
      {
        title: `${loaderData?.[0]?.taxYear ?? DEFAULT_TAX_YEAR} 1099 Overview | SoloLedger`,
      },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const navigate = Route.useNavigate();
  const { year: searchYear } = Route.useSearch();
  const year = searchYear ?? DEFAULT_TAX_YEAR;

  const { data, isLoading } = useStatsQuery(year);
  const { data: invoices = [] } = useInvoicesQuery();

  const clientBreakdown = useMemo<ClientRevenueEntry[]>(() => {
    const totalsByClient = new Map<string, ClientRevenueEntry>();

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

  return (
    <Container>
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
              onValueChange={(nextYear: string | null) => {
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
        <IrsDeadlineBanner
          taxYear={year}
          quarter={nextDeadline.quarter}
          periodLabel={nextDeadline.periodLabel}
          dueDateLabel={nextDeadline.dueDateLabel}
          daysRemaining={nextDeadline.daysRemaining}
          reservedCents={activeQuarterBucket?.taxReserveCents ?? 0}
        />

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
        <MonthlyCashflowChart monthly={data.monthly} />

        {/* Bottom Grid: IRS Quarters + Client Revenue Breakdown */}
        <div className="grid gap-6 lg:grid-cols-3">
          <IrsQuartersCard quarters={data.irsQuarters} upcomingQuarter={nextDeadline.quarter} />
          <ClientRevenueCard
            taxYear={data.taxYear}
            totalCollectedCents={data.summary.totalCollectedCents}
            clients={clientBreakdown}
          />
        </div>
      </div>
    </Container>
  );
}
