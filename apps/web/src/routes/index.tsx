import { isInvoiceOverdue } from "@solo-ledger/shared";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, CreditCard, DollarSign, Download, Landmark, Receipt, ShieldCheck } from "lucide-react";
import { useMemo } from "react";

import type { ClientRevenueEntry } from "@/features/dashboard/client-revenue-card";

import { Container } from "@/components/layout/container";
import { buttonVariants } from "@/components/ui/button";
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

  const overdueInvoices = useMemo(
    () => invoices.filter(inv => isInvoiceOverdue(inv)),
    [invoices],
  );

  const overdueTotalCents = useMemo(
    () => overdueInvoices.reduce((sum, inv) => sum + inv.subtotalCents, 0),
    [overdueInvoices],
  );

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
    = data.summary.netProfitCents > 0
      ? Math.round((data.summary.taxReserveCents / data.summary.netProfitCents) * 1000) / 10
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
            <div>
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
            <a
              href={`/api/stats/export?year=${year}`}
              download={`sololedger-schedule-c-${year}.csv`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export CSV
            </a>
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

        {overdueInvoices.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm">
            <div className="flex items-center gap-2.5 text-rose-300">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>
                <strong>
                  {overdueInvoices.length}
                  {" "}
                  overdue
                  {" "}
                  {overdueInvoices.length === 1
                    ? "invoice"
                    : "invoices"}
                </strong>
                {" "}
                totaling
                {" "}
                <strong className="tabular-nums text-rose-200">{formatCurrency(overdueTotalCents)}</strong>
                {" "}
                past due date.
              </span>
            </div>
            <Link
              to="/invoices"
              className="text-xs font-medium text-rose-300 underline-offset-4 hover:underline"
            >
              Review Invoices →
            </Link>
          </div>
        )}

        {/* KPI Summary Cards */}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <KpiCard
            label="Total Billed"
            value={formatCurrency(data.summary.totalBilledCents)}
            sublabel="All non-void invoices issued"
            icon={<Receipt className="h-4 w-4 text-muted-foreground" />}
          />
          <KpiCard
            label="Collected (1099 Gross)"
            value={formatCurrency(data.summary.totalCollectedCents)}
            sublabel={`Net profit: ${formatCurrency(data.summary.netProfitCents)}`}
            icon={<DollarSign className="h-4 w-4 text-muted-foreground" />}
          />
          <KpiCard
            label="Deductible Expenses"
            value={formatCurrency(data.summary.totalDeductibleExpensesCents)}
            sublabel="Schedule C business write-offs"
            valueClassName="text-sky-400"
            icon={<CreditCard className="h-4 w-4 text-sky-400" />}
          />
          <KpiCard
            label="Tax Set-Aside Reserve"
            value={formatCurrency(data.summary.taxReserveCents)}
            sublabel={
              effectiveReserveRate > 0
                ? `${effectiveReserveRate}% of net profit`
                : "Earmarked for 1040-ES"
            }
            valueClassName="text-amber-400"
            icon={<Landmark className="h-4 w-4 text-amber-400" />}
          />
          <KpiCard
            label="Safe to Spend (Net)"
            value={formatCurrency(data.summary.safeToSpendCents)}
            sublabel="Collected minus expenses & tax"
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
