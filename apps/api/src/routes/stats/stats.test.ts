import { migrate } from "drizzle-orm/libsql/migrator";
import { testClient } from "hono/testing";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";

import { buildApp } from "../../app.js";
import { createDb } from "../../db/index.js";
import { createFakeServices } from "../../test/fakes.js";

const migrationsFolder = fileURLToPath(new URL("../../db/migrations", import.meta.url));

describe("stats API", () => {
  let client: ReturnType<typeof testClient<ReturnType<typeof buildApp>>>;

  beforeEach(async () => {
    const db = createDb(":memory:");
    await migrate(db, { migrationsFolder });
    const app = buildApp(db, createFakeServices());
    client = testClient(app);
  });

  it("returns zeroed summary, 4 IRS quarters, and 12 monthly buckets on an empty year", async () => {
    const res = await client.api.stats.$get({
      query: { year: "2026" },
    });

    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.taxYear).toBe(2026);
    expect(data.summary).toEqual({
      totalBilledCents: 0,
      totalCollectedCents: 0,
      totalDeductibleExpensesCents: 0,
      netProfitCents: 0,
      outstandingCents: 0,
      taxReserveCents: 0,
      safeToSpendCents: 0,
    });
    expect(data.irsQuarters).toHaveLength(4);
    expect(data.monthly).toHaveLength(12);
    expect(data.byClient).toEqual([]);
    expect(data.byExpenseCategory).toEqual([]);
  });

  it("isolates tax years and clamps net profit & tax reserve to zero when expenses exceed income", async () => {
    const clientRes = await client.api.clients.$post({
      json: {
        name: "Acme Corp",
        email: "ap@acme.test",
        defaultRateCents: 10000,
        paymentTermsDays: 10,
      },
    });
    if (clientRes.status !== 201) {
      throw new Error("Expected 201");
    }
    const createdClient = await clientRes.json();

    // 2025 paid invoice (should NOT appear in 2026 stats)
    await client.api.invoices.$post({
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2025-001",
        status: "paid",
        issueDate: "2025-11-01",
        dueDate: "2025-11-11",
        paidDate: "2025-11-10",
        taxRateBps: 3000,
        lineItems: [
          { description: "2025 Work", quantity: 10, unitPriceCents: 10000 },
        ],
      },
    });

    // 2026 paid invoice ($500) + 2026 expense ($800) -> net profit & tax reserve clamp to $0
    await client.api.invoices.$post({
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2026-001",
        status: "paid",
        issueDate: "2026-02-01",
        dueDate: "2026-02-11",
        paidDate: "2026-02-15",
        taxRateBps: 3000,
        lineItems: [
          { description: "2026 Work", quantity: 5, unitPriceCents: 10000 },
        ],
      },
    });

    await client.api.expenses.$post({
      json: {
        vendor: "Apple",
        description: "MacBook repair",
        category: "equipment",
        expenseDate: "2026-02-20",
        amountCents: 80000,
        businessUseBps: 10000,
      },
    });

    const statsRes = await client.api.stats.$get({
      query: { year: "2026" },
    });
    expect(statsRes.status).toBe(200);
    const stats = await statsRes.json();

    expect(stats.summary.totalCollectedCents).toBe(50000);
    expect(stats.summary.totalDeductibleExpensesCents).toBe(80000);
    expect(stats.summary.netProfitCents).toBe(0);
    expect(stats.summary.taxReserveCents).toBe(0);
    expect(stats.summary.safeToSpendCents).toBe(-30000);
  });
});
