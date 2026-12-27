import { describe, expect, it } from "vitest";

import { buildScheduleCCsv } from "./csv.js";

describe("buildScheduleCCsv", () => {
  it("formats summary, income, and escaped expense rows for a tax year", () => {
    const csv = buildScheduleCCsv({
      taxYear: 2026,
      summary: {
        totalCollectedCents: 200000,
        totalDeductibleExpensesCents: 50000,
        netProfitCents: 150000,
        taxReserveCents: 45000,
        safeToSpendCents: 105000,
      },
      incomeRows: [
        {
          paidDate: "2026-04-10",
          quarter: "Q2",
          invoiceNumber: "INV-2026-001",
          clientName: "Acme, Inc.",
          amountCents: 200000,
        },
      ],
      expenseRows: [
        {
          expenseDate: "2026-04-20",
          quarter: "Q2",
          vendor: "Apple",
          category: "equipment",
          description: "Studio Display \"Pro\"",
          amountCents: 50000,
          businessUseBps: 10000,
          deductibleCents: 50000,
        },
      ],
    });

    expect(csv).toContain("SoloLedger 2026 Schedule C & 1099 Tax Summary");
    expect(csv).toContain("Net Schedule C Profit,1500.00");
    expect(csv).toContain("2026-04-10,Q2,INV-2026-001,\"Acme, Inc.\",2000.00");
    expect(csv).toContain("2026-04-20,Q2,Apple,equipment,\"Studio Display \"\"Pro\"\"\",500.00,100.00,500.00");
  });
});
