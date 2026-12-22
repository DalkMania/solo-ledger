import type { IrsQuarter } from "@solo-ledger/shared";

import { createRoute, z } from "@hono/zod-openapi";
import { getIrsEstimatedTaxQuarter } from "@solo-ledger/shared";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent } from "stoker/openapi/helpers";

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
    outstandingCents: z.number().int(),
    taxReserveCents: z.number().int(),
    safeToSpendCents: z.number().int(),
  }),
  irsQuarters: z.array(
    z.object({
      quarter: z.enum(["Q1", "Q2", "Q3", "Q4"]),
      collectedCents: z.number().int(),
      taxReserveCents: z.number().int(),
    }),
  ),
  monthly: z.array(
    z.object({
      month: z.string(), // '01' .. '12'
      billedCents: z.number().int(),
      collectedCents: z.number().int(),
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

const router = createRouter().openapi(getStatsRoute, async (c) => {
  const db = c.get("db");
  const { year } = c.req.valid("query");
  const taxYear = year ?? new Date().getFullYear();

  const allInvoices = await db.query.invoices.findMany({
    with: { client: true },
  });

  let totalBilledCents = 0;
  let totalCollectedCents = 0;
  let outstandingCents = 0;
  let taxReserveCents = 0;

  const quarterMap: Record<IrsQuarter, { collectedCents: number; taxReserveCents: number }> = {
    Q1: { collectedCents: 0, taxReserveCents: 0 },
    Q2: { collectedCents: 0, taxReserveCents: 0 },
    Q3: { collectedCents: 0, taxReserveCents: 0 },
    Q4: { collectedCents: 0, taxReserveCents: 0 },
  };

  const monthlyMap = Array.from({ length: 12 }, (_, idx) => ({
    month: String(idx + 1).padStart(2, "0"),
    billedCents: 0,
    collectedCents: 0,
    taxReserveCents: 0,
  }));

  const clientMap = new Map<
    string,
    { clientId: string; clientName: string; billedCents: number; collectedCents: number }
  >();

  for (const inv of allInvoices) {
    const issueYear = Number(inv.issueDate.slice(0, 4));
    const issueMonthIdx = Number(inv.issueDate.slice(5, 7)) - 1;

    if (issueYear === taxYear) {
      totalBilledCents += inv.subtotalCents;
      if (inv.status === "sent" || inv.status === "overdue") {
        outstandingCents += inv.subtotalCents;
      }
      const m = monthlyMap[issueMonthIdx];
      if (m)
        m.billedCents += inv.subtotalCents;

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
        taxReserveCents += inv.taxReserveCents;

        quarterMap[paidBucket.quarter].collectedCents += inv.subtotalCents;
        quarterMap[paidBucket.quarter].taxReserveCents += inv.taxReserveCents;

        const paidMonthIdx = Number(inv.paidDate.slice(5, 7)) - 1;
        const pm = monthlyMap[paidMonthIdx];
        if (pm) {
          pm.collectedCents += inv.subtotalCents;
          pm.taxReserveCents += inv.taxReserveCents;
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

  return c.json(
    {
      taxYear,
      summary: {
        totalBilledCents,
        totalCollectedCents,
        outstandingCents,
        taxReserveCents,
        safeToSpendCents: totalCollectedCents - taxReserveCents,
      },
      irsQuarters: (["Q1", "Q2", "Q3", "Q4"] as const).map(quarter => ({
        quarter,
        ...quarterMap[quarter],
      })),
      monthly: monthlyMap,
      byClient: Array.from(clientMap.values()).sort((a, b) => b.collectedCents - a.collectedCents),
    },
    HttpStatusCodes.OK,
  );
});

export default router;
