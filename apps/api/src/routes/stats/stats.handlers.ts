import type { RouteHandler } from "@hono/zod-openapi";
import type {
  ExpenseCategory,
  IrsQuarter,
  ScheduleCExpenseCsvRow,
  ScheduleCIncomeCsvRow,
} from "@solo-ledger/shared";

import {
  buildScheduleCCsv,
  calculateTaxReserveCents,
  getIrsEstimatedTaxQuarter,
  isInvoiceOverdue,
} from "@solo-ledger/shared";
import { eq } from "drizzle-orm";
import * as HttpStatusCodes from "stoker/http-status-codes";

import type { AppBindings } from "../../lib/create-app.js";
import type { ExportScheduleCCsvRoute, GetStatsRoute } from "./stats.routes.js";

import { settings } from "../../db/schema";

export const getStats: RouteHandler<GetStatsRoute, AppBindings> = async (c) => {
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

  const quarterMap: Record<IrsQuarter, { collectedCents: number; deductibleExpensesCents: number }> = {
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
      if (inv.status === "sent" || inv.status === "overdue" || isInvoiceOverdue(inv)) {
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

      categoryMap.set(exp.category, (categoryMap.get(exp.category) ?? 0) + exp.deductibleCents);
    }
  }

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
};

export const exportScheduleCCsv: RouteHandler<ExportScheduleCCsvRoute, AppBindings> = async (c) => {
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
};
