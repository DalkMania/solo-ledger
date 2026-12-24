import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";

type KpiCardProps = {
  label: string;
  value: string;
  sublabel: string;
  valueClassName?: string;
  icon: React.ReactNode;
};

export function KpiCard({ label, value, sublabel, valueClassName = "", icon }: KpiCardProps) {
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
