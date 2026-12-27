import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";

export type ClientRevenueEntry = {
  name: string;
  collectedCents: number;
};

export function ClientRevenueCard({
  taxYear,
  totalCollectedCents,
  clients,
}: {
  taxYear: number;
  totalCollectedCents: number;
  clients: ClientRevenueEntry[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Client Revenue Breakdown</CardTitle>
        <CardDescription>
          Share of
          {" "}
          {taxYear}
          {" "}
          collected 1099 income by client
        </CardDescription>
      </CardHeader>
      <CardContent>
        {clients.length === 0
          ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No paid invoices recorded for
                {taxYear}
                {" "}
                yet.
              </p>
            )
          : (
              <div className="space-y-4">
                {clients.map((client) => {
                  const sharePercent
                    = totalCollectedCents > 0
                      ? Math.round((client.collectedCents / totalCollectedCents) * 100)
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
  );
}
