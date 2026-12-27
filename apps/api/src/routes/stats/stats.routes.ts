import { createRoute, z } from "@hono/zod-openapi";
import { EXPENSE_CATEGORIES } from "@solo-ledger/shared";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent } from "stoker/openapi/helpers";

const tags = ["Stats"];

export const statsQuerySchema = z.object({
  year: z
    .string()
    .regex(/^\d{4}$/)
    .transform(Number)
    .optional(),
});

export const dashboardStatsSchema = z.object({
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

export const getStats = createRoute({
  path: "/stats",
  method: "get",
  tags,
  request: {
    query: statsQuerySchema,
  },
  responses: {
    [HttpStatusCodes.OK]: jsonContent(dashboardStatsSchema, "1099 financial & tax overview for a tax year"),
  },
});

export const exportScheduleCCsv = createRoute({
  path: "/stats/export",
  method: "get",
  tags,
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

export type GetStatsRoute = typeof getStats;
export type ExportScheduleCCsvRoute = typeof exportScheduleCCsv;
