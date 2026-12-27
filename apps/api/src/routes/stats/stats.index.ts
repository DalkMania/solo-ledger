import type { ExpenseCategory, IrsQuarter, ScheduleCExpenseCsvRow, ScheduleCIncomeCsvRow } from "@solo-ledger/shared";

import { createRoute, z } from "@hono/zod-openapi";
import {
  buildScheduleCCsv,
  calculateTaxReserveCents,
  EXPENSE_CATEGORIES,
  getIrsEstimatedTaxQuarter,
} from "@solo-ledger/shared";
import { eq } from "drizzle-orm";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent } from "stoker/openapi/helpers";

import { settings } from "../../db/schema";
import { createRouter } from "../../lib/create-app.js";

const statsQuerySchema = z.object({
  year: z
    .string()
    .regex(/^\d{4}$/)
    .transform(Number)
    .optional(),
});

const dashboardStatsSchema = z.object({
  taxYear: z.number().int(),
  summary: z.object({
    totalBilledCents: z.number().int(),
    totalCollectedCents: z.number().int(),
    totalDeductibleExpensesCents: z.number().int(),
    netProfitCents: z.number().int(),
    outstandingCents: z.number().int(),
    taxReserveCents: z.number().int(),
    safeToSpendCents: z.number().int(),
  }),
  irsQuarters: z.array(
    z.object({
      quarter: z.enum(["Q1", "Q2", "Q3", "Q4"]),
      collectedCents: z.number().int(),
      deductibleExpensesCents: z.number().int(),
      netProfitCents: z.number().int(),
      taxReserveCents: z.number().int(),
    }),
  ),
  monthly: z.array(
    z.object({
      month: z.string(), // '01' .. '12'
      billedCents: z.number().int(),
      collectedCents: z.number().int(),
      deductibleExpensesCents: z.number().int(),
      taxReserveCents: z.number().int(),
    }),
  ),
  byClient: z.array(
    z.object({
      clientId: z.string(),
      clientName: z.string(),
      billedCents: z.number().int(),
      collectedCents: z.number().int(),
    }),
  ),
  byExpenseCategory: z.array(
    z.object({
      category: z.enum(EXPENSE_CATEGORIES),
      deductibleCents: z.number().int(),
    }),
  ),
});

const getStatsRoute = createRoute({
  path: "/stats",
  method: "get",
  tags: ["Stats"],
  request: {
    query: statsQuerySchema,
  },
  responses: {
    [HttpStatusCodes.OK]: jsonContent(dashboardStatsSchema, "1099 financial & tax overview for a tax year"),
  },
});

const getExportRoute = createRoute({
  path: "/stats/export",
  method: "get",
  tags: ["Stats"],
  request: {
    query: statsQuerySchema,
  },
  responses: {
    [HttpStatusCodes.OK]: {
      content: {
        "text/csv": {
          schema: z.string(),
        },
      },
      description: "Year-end Schedule C & 1099 CSV export",
    },
  },
});

const router = createRouter().openapi(getStatsRoute, async (c) => {
  const db = c.get("db");
  const { year } = c.req.valid("query");
  const taxYear = year ?? new Date().getFullYear();

  const [allInvoices, allExpenses, userSettings] = await Promise.all([
    db.query.invoices.findMany({
      with: { client: true },
    }),
    db.query.expenses.findMany(),
    db.query.settings.findFirst({
      where: eq(settings.id, "default"),
    }),
  ]);

  const effectiveTaxRateBps = userSettings?.defaultTaxRateBps ?? 3000;

  let totalBilledCents = 0;
  let totalCollectedCents = 0;
  let totalDeductibleExpensesCents = 0;
  let outstandingCents = 0;

  const quarterMap: Record<
    IrsQuarter,
    { collectedCents: number; deductibleExpensesCents: number }
  > = {
    Q1: { collectedCents: 0, deductibleExpensesCents: 0 },
    Q2: { collectedCents: 0, deductibleExpensesCents: 0 },
    Q3: { collectedCents: 0, deductibleExpensesCents: 0 },
    Q4: { collectedCents: 0, deductibleExpensesCents: 0 },
  };

  const monthlyMap = Array.from({ length: 12 }, (_, idx) => ({
    month: String(idx + 1).padStart(2, "0"),
    billedCents: 0,
    collectedCents: 0,
    deductibleExpensesCents: 0,
    taxReserveCents: 0,
  }));

  const clientMap = new Map<
    string,
    { clientId: string; clientName: string; billedCents: number; collectedCents: number }
  >();

  const categoryMap = new Map<ExpenseCategory, number>();

  for (const inv of allInvoices) {
    const issueYear = Number(inv.issueDate.slice(0, 4));
    const issueMonthIdx = Number(inv.issueDate.slice(5, 7)) - 1;

    if (issueYear === taxYear) {
      totalBilledCents += inv.subtotalCents;
      if (inv.status === "sent" || inv.status === "overdue") {
        outstandingCents += inv.subtotalCents;
      }
      const m = monthlyMap[issueMonthIdx];
      if (m) {
        m.billedCents += inv.subtotalCents;
      }

      const existingClient = clientMap.get(inv.clientId) ?? {
        clientId: inv.clientId,
        clientName: inv.client.name,
        billedCents: 0,
        collectedCents: 0,
      };
      existingClient.billedCents += inv.subtotalCents;
      clientMap.set(inv.clientId, existingClient);
    }

    // Cash-basis 1099 income is recognized when paidDate occurs
    if (inv.status === "paid" && inv.paidDate) {
      const paidBucket = getIrsEstimatedTaxQuarter(inv.paidDate);
      if (paidBucket.taxYear === taxYear) {
        totalCollectedCents += inv.subtotalCents;
        quarterMap[paidBucket.quarter].collectedCents += inv.subtotalCents;

        const paidMonthIdx = Number(inv.paidDate.slice(5, 7)) - 1;
        const pm = monthlyMap[paidMonthIdx];
        if (pm) {
          pm.collectedCents += inv.subtotalCents;
        }

        const existingClient = clientMap.get(inv.clientId) ?? {
          clientId: inv.clientId,
          clientName: inv.client.name,
          billedCents: 0,
          collectedCents: 0,
        };
        existingClient.collectedCents += inv.subtotalCents;
        clientMap.set(inv.clientId, existingClient);
      }
    }
  }

  // Cash-basis deductible expenses recognized by expenseDate
  for (const exp of allExpenses) {
    const expBucket = getIrsEstimatedTaxQuarter(exp.expenseDate);
    if (expBucket.taxYear === taxYear) {
      totalDeductibleExpensesCents += exp.deductibleCents;
      quarterMap[expBucket.quarter].deductibleExpensesCents += exp.deductibleCents;

      const expMonthIdx = Number(exp.expenseDate.slice(5, 7)) - 1;
      const em = monthlyMap[expMonthIdx];
      if (em) {
        em.deductibleExpensesCents += exp.deductibleCents;
      }

      categoryMap.set(
        exp.category,
        (categoryMap.get(exp.category) ?? 0) + exp.deductibleCents,
      );
    }
  }

  // Compute monthly tax reserve on monthly net profit
  for (const m of monthlyMap) {
    const monthlyNetCents = Math.max(0, m.collectedCents - m.deductibleExpensesCents);
    m.taxReserveCents = calculateTaxReserveCents(monthlyNetCents, effectiveTaxRateBps);
  }

  const netProfitCents = Math.max(0, totalCollectedCents - totalDeductibleExpensesCents);
  const taxReserveCents = calculateTaxReserveCents(netProfitCents, effectiveTaxRateBps);
  const safeToSpendCents = totalCollectedCents - totalDeductibleExpensesCents - taxReserveCents;

  return c.json(
    {
      taxYear,
      summary: {
        totalBilledCents,
        totalCollectedCents,
        totalDeductibleExpensesCents,
        netProfitCents,
        outstandingCents,
        taxReserveCents,
        safeToSpendCents,
      },
      irsQuarters: (["Q1", "Q2", "Q3", "Q4"] as const).map((quarter) => {
        const { collectedCents, deductibleExpensesCents } = quarterMap[quarter];
        const quarterNetProfitCents = Math.max(0, collectedCents - deductibleExpensesCents);
        return {
          quarter,
          collectedCents,
          deductibleExpensesCents,
          netProfitCents: quarterNetProfitCents,
          taxReserveCents: calculateTaxReserveCents(quarterNetProfitCents, effectiveTaxRateBps),
        };
      }),
      monthly: monthlyMap,
      byClient: Array.from(clientMap.values()).sort((a, b) => b.collectedCents - a.collectedCents),
      byExpenseCategory: Array.from(categoryMap.entries())
        .map(([category, deductibleCents]) => ({ category, deductibleCents }))
        .sort((a, b) => b.deductibleCents - a.deductibleCents),
    },
    HttpStatusCodes.OK,
  );
}).openapi(getExportRoute, async (c) => {
  const db = c.get("db");
  const { year } = c.req.valid("query");
  const taxYear = year ?? new Date().getFullYear();

  const [allInvoices, allExpenses, userSettings] = await Promise.all([
    db.query.invoices.findMany({
      with: { client: true },
      orderBy: (fields, { asc }) => [
        asc(fields.paidDate),
      ],
    }),
    db.query.expenses.findMany({
      orderBy: (fields, { asc }) => [
        asc(fields.expenseDate),
      ],
    }),
    db.query.settings.findFirst({
      where: eq(settings.id, "default"),
    }),
  ]);

  const effectiveTaxRateBps = userSettings?.defaultTaxRateBps ?? 3000;

  let totalCollectedCents = 0;
  let totalDeductibleExpensesCents = 0;
  const incomeRows: ScheduleCIncomeCsvRow[] = [];
  const expenseRows: ScheduleCExpenseCsvRow[] = [];

  for (const inv of allInvoices) {
    if (inv.status === "paid" && inv.paidDate) {
      const paidBucket = getIrsEstimatedTaxQuarter(inv.paidDate);
      if (paidBucket.taxYear === taxYear) {
        totalCollectedCents += inv.subtotalCents;
        incomeRows.push({
          paidDate: inv.paidDate,
          quarter: paidBucket.quarter,
          invoiceNumber: inv.invoiceNumber,
          clientName: inv.client.name,
          amountCents: inv.subtotalCents,
        });
      }
    }
  }

  for (const exp of allExpenses) {
    const expBucket = getIrsEstimatedTaxQuarter(exp.expenseDate);
    if (expBucket.taxYear === taxYear) {
      totalDeductibleExpensesCents += exp.deductibleCents;
      expenseRows.push({
        expenseDate: exp.expenseDate,
        quarter: expBucket.quarter,
        vendor: exp.vendor,
        category: exp.category,
        description: exp.description,
        amountCents: exp.amountCents,
        businessUseBps: exp.businessUseBps,
        deductibleCents: exp.deductibleCents,
      });
    }
  }

  const netProfitCents = Math.max(0, totalCollectedCents - totalDeductibleExpensesCents);
  const taxReserveCents = calculateTaxReserveCents(netProfitCents, effectiveTaxRateBps);
  const safeToSpendCents = totalCollectedCents - totalDeductibleExpensesCents - taxReserveCents;

  const csv = buildScheduleCCsv({
    taxYear,
    summary: {
      totalCollectedCents,
      totalDeductibleExpensesCents,
      netProfitCents,
      taxReserveCents,
      safeToSpendCents,
    },
    incomeRows,
    expenseRows,
  });

  return c.body(csv, HttpStatusCodes.OK, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="sololedger-schedule-c-${taxYear}.csv"`,
  });
});
;

export default router;
