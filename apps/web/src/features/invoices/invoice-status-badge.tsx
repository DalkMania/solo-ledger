import { Badge } from "@/components/ui/badge";

export function InvoiceStatusBadge({
  status,
  daysOverdue = 0,
}: {
  status: string;
  daysOverdue?: number;
}) {
  if (status === "paid") {
    return (
      <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-400 capitalize">
        <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Paid
      </Badge>
    );
  }

  if (status === "overdue") {
    return (
      <Badge variant="outline" className="border-rose-500/30 bg-rose-500/10 text-rose-400 capitalize">
        <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-rose-400" />
        Overdue
        {daysOverdue > 0
          ? ` (${daysOverdue}d)`
          : ""}
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-400 capitalize">
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-amber-400" />
      {status}
    </Badge>
  );
}
