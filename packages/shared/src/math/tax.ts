export type IrsQuarter = "Q1" | "Q2" | "Q3" | "Q4";

export type LineItemInput = {
  quantity: number;
  unitPriceCents: number;
};

export function calculateLineTotalCents(item: LineItemInput): number {
  return Math.round(item.quantity * item.unitPriceCents);
}

export function calculateSubtotalCents(items: readonly LineItemInput[]): number {
  return items.reduce((sum, item) => sum + calculateLineTotalCents(item), 0);
}

export function calculateTaxReserveCents(amountCents: number, taxRateBps: number): number {
  if (amountCents < 0 || taxRateBps < 0) {
    throw new Error("Amount and tax rate basis points must be non-negative");
  }
  return Math.round((amountCents * taxRateBps) / 10_000);
}

export function getIrsEstimatedTaxQuarter(isoDate: string): {
  taxYear: number;
  quarter: IrsQuarter;
} {
  const [yearStr, monthStr] = isoDate.split("-");
  const taxYear = Number(yearStr);
  const month = Number(monthStr);

  if (!taxYear || !month || month < 1 || month > 12) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }

  if (month <= 3)
    return { taxYear, quarter: "Q1" };
  if (month <= 5)
    return { taxYear, quarter: "Q2" };
  if (month <= 8)
    return { taxYear, quarter: "Q3" };
  return { taxYear, quarter: "Q4" };
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [yearStr, monthStr, dayStr] = isoDate.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!year || !month || !day) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day + days));
  return utcDate.toISOString().slice(0, 10);
}
