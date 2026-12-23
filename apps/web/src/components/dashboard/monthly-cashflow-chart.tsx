import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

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
  const monthPart = rawMonth.includes("-")
    ? rawMonth.split("-")[1]
    : rawMonth;
  const idx = Number(monthPart) - 1;
  return MONTH_NAMES[idx] ?? rawMonth;
}

type MonthlyBucket = {
  month: string;
  billedCents: number;
  collectedCents: number;
  taxReserveCents: number;
};

export function MonthlyCashflowChart({ monthly }: { monthly: MonthlyBucket[] }) {
  const chartData = monthly.map(m => ({
    month: formatMonthLabel(m.month),
    Billed: m.billedCents / 100,
    SafeToSpend: (m.collectedCents - m.taxReserveCents) / 100,
    TaxReserve: m.taxReserveCents / 100,
  }));

  return (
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
  );
}
