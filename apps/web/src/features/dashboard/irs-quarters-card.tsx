import type { IrsQuarterKey } from "@/lib/irs-deadlines";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";

type QuarterBucket = {
  quarter: IrsQuarterKey;
  collectedCents: number;
  taxReserveCents: number;
};

export function IrsQuartersCard({
  quarters,
  upcomingQuarter,
}: {
  quarters: QuarterBucket[];
  upcomingQuarter: IrsQuarterKey;
}) {
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="text-base">IRS Form 1040-ES Quarterly Estimated Tax Buckets</CardTitle>
        <CardDescription>
          Grouped by official IRS estimated payment periods (Q1: Jan–Mar, Q2: Apr–May, Q3: Jun–Aug, Q4: Sep–Dec)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-2">
          {quarters.map((q) => {
            const isNext = q.quarter === upcomingQuarter;

            return (
              <div
                key={q.quarter}
                className={`rounded-lg border p-4 transition-colors ${
                  isNext ? "border-amber-500/40 bg-amber-500/5" : "bg-background/60"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className={isNext ? "border-amber-500/40 text-amber-300" : ""}>
                    {q.quarter}
                  </Badge>
                  {isNext && <span className="text-[11px] font-medium text-amber-400">Upcoming Due Date</span>}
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
  );
}
