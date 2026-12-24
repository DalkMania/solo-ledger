import { CalendarClock } from "lucide-react";

import type { IrsQuarterKey } from "@/lib/irs-deadlines";

import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/format";

type IrsDeadlineBannerProps = {
  taxYear: number;
  quarter: IrsQuarterKey;
  periodLabel: string;
  dueDateLabel: string;
  daysRemaining: number | null;
  reservedCents: number;
};

export function IrsDeadlineBanner({
  taxYear,
  quarter,
  periodLabel,
  dueDateLabel,
  daysRemaining,
  reservedCents,
}: IrsDeadlineBannerProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-5 py-4">
      <div className="flex items-center gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/15 text-amber-400">
          <CalendarClock className="h-5 w-5" />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-foreground">
              Next IRS 1040-ES Deadline:
              {dueDateLabel}
            </span>
            <Badge variant="outline" className="border-amber-500/40 text-amber-300 tabular-nums">
              {quarter}
              {" "}
              (
              {periodLabel}
              )
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {daysRemaining !== null
              ? `${daysRemaining} ${
                daysRemaining === 1
                  ? "day"
                  : "days"
              } remaining for ${quarter} estimated tax payment`
              : `Final ${taxYear} estimated tax installment period`}
          </p>
        </div>
      </div>

      <div className="text-right tabular-nums">
        <div className="text-xs font-medium uppercase tracking-wider text-amber-300/80">
          {quarter}
          {" "}
          Earmarked Reserve
        </div>
        <div className="text-xl font-bold text-amber-400">{formatCurrency(reservedCents)}</div>
      </div>
    </div>
  );
}
