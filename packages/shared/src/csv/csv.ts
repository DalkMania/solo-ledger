import type { IrsQuarter } from "../math/tax";

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(",") || str.includes("\"") || str.includes("\n") || str.includes("\r")) {
    return `"${str.replaceAll("\"", "\"\"")}"`;
  }
  return str;
}

function formatCentsPlain(cents: number): string {
  return (cents / 100).toFixed(2);
}

export type ScheduleCIncomeCsvRow = {
  paidDate: string;
  quarter: IrsQuarter;
  invoiceNumber: string;
  clientName: string;
  amountCents: number;
};

export type ScheduleCExpenseCsvRow = {
  expenseDate: string;
  quarter: IrsQuarter;
  vendor: string;
  category: string;
  description: string;
  amountCents: number;
  businessUseBps: number;
  deductibleCents: number;
};

export type BuildScheduleCCsvInput = {
  taxYear: number;
  summary: {
    totalCollectedCents: number;
    totalDeductibleExpensesCents: number;
    netProfitCents: number;
    taxReserveCents: number;
    safeToSpendCents: number;
  };
  incomeRows: ScheduleCIncomeCsvRow[];
  expenseRows: ScheduleCExpenseCsvRow[];
};

export function buildScheduleCCsv({
  taxYear,
  summary,
  incomeRows,
  expenseRows,
}: BuildScheduleCCsvInput): string {
  const lines: string[] = [];

  const pushRow = (cells: Array<string | number>): void => {
    lines.push(cells.map(escapeCsvCell).join(","));
  };

  // Section 1: Annual Summary
  pushRow([`SoloLedger ${taxYear} Schedule C & 1099 Tax Summary`]);
  pushRow(["Metric", "Amount (USD)"]);
  pushRow([
    "Collected Gross Income (1099)",
    formatCentsPlain(summary.totalCollectedCents),
  ]);
  pushRow([
    "Total Deductible Expenses",
    formatCentsPlain(summary.totalDeductibleExpensesCents),
  ]);
  pushRow([
    "Net Schedule C Profit",
    formatCentsPlain(summary.netProfitCents),
  ]);
  pushRow([
    "Estimated Tax Set-Aside Reserve",
    formatCentsPlain(summary.taxReserveCents),
  ]);
  pushRow([
    "Safe to Spend (Net)",
    formatCentsPlain(summary.safeToSpendCents),
  ]);

  lines.push("");

  // Section 2: Collected 1099 Income (Cash-Basis by Paid Date)
  pushRow(["Collected 1099 Income (Cash-Basis)"]);
  pushRow([
    "Paid Date",
    "IRS Quarter",
    "Invoice #",
    "Client",
    "Amount (USD)",
  ]);
  for (const row of incomeRows) {
    pushRow([
      row.paidDate,
      row.quarter,
      row.invoiceNumber,
      row.clientName,
      formatCentsPlain(row.amountCents),
    ]);
  }

  lines.push("");

  // Section 3: Deductible Business Expenses (Cash-Basis by Expense Date)
  pushRow(["Deductible Schedule C Expenses"]);
  pushRow([
    "Expense Date",
    "IRS Quarter",
    "Vendor",
    "Category",
    "Description",
    "Gross Amount (USD)",
    "Business Use (%)",
    "Deductible Amount (USD)",
  ]);
  for (const row of expenseRows) {
    pushRow([
      row.expenseDate,
      row.quarter,
      row.vendor,
      row.category,
      row.description,
      formatCentsPlain(row.amountCents),
      (row.businessUseBps / 100).toFixed(2),
      formatCentsPlain(row.deductibleCents),
    ]);
  }

  return `${lines.join("\n")}\n`;
}
