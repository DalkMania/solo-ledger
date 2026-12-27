import { migrate } from "drizzle-orm/libsql/migrator";
import { testClient } from "hono/testing";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";

import { buildApp } from "../../app.js";
import { createDb } from "../../db/index.js";
import { createFakeServices } from "../../test/fakes.js";

const migrationsFolder = fileURLToPath(new URL("../../db/migrations", import.meta.url));

describe("expenses & Schedule C Deductions API", () => {
  let db: ReturnType<typeof createDb>;
  let services: ReturnType<typeof createFakeServices>;
  let client: ReturnType<typeof testClient<ReturnType<typeof buildApp>>>;

  beforeEach(async () => {
    db = createDb(":memory:");
    await migrate(db, { migrationsFolder });
    services = createFakeServices();
    const app = buildApp(db, services);
    client = testClient(app);
  });

  it("creates, updates, lists, and deletes expenses with basis-point deduction math", async () => {
    // 1. Create a 100% business expense ($100.00 -> $100.00 deductible)
    const softwareRes = await client.api.expenses.$post({
      json: {
        vendor: "Vercel",
        description: "Pro Hosting Plan",
        category: "hosting_cloud",
        expenseDate: "2026-02-15",
        amountCents: 10000,
        businessUseBps: 10000,
      },
    });
    expect(softwareRes.status).toBe(201);
    if (softwareRes.status !== 201) {
      throw new Error("Expected 201");
    }
    const software = await softwareRes.json();
    expect(software.deductibleCents).toBe(10000);

    // 2. Create a 50% business-use expense ($80.00 -> $40.00 deductible)
    const mealRes = await client.api.expenses.$post({
      json: {
        vendor: "Blue Bottle Coffee",
        description: "Client strategy meeting",
        category: "travel_meals",
        expenseDate: "2026-04-12",
        amountCents: 8000,
        businessUseBps: 5000,
      },
    });
    expect(mealRes.status).toBe(201);
    if (mealRes.status !== 201) {
      throw new Error("Expected 201");
    }
    const meal = await mealRes.json();
    expect(meal.deductibleCents).toBe(4000);

    // 3. Patch amountCents and verify deductibleCents recalculates cleanly
    const patchRes = await client.api.expenses[":id"].$patch({
      param: { id: meal.id },
      json: { amountCents: 10000 },
    });
    expect(patchRes.status).toBe(200);
    if (patchRes.status !== 200) {
      throw new Error("Expected 200");
    }
    const patchedMeal = await patchRes.json();
    expect(patchedMeal.deductibleCents).toBe(5000);

    // 4. List returns expenses sorted newest first
    const listRes = await client.api.expenses.$get();
    expect(listRes.status).toBe(200);
    const items = await listRes.json();
    expect(items).toHaveLength(2);
    expect(items[0]?.vendor).toBe("Blue Bottle Coffee");

    // 5. Delete removes the record
    const delRes = await client.api.expenses[":id"].$delete({
      param: { id: software.id },
    });
    expect(delRes.status).toBe(204);

    const listAfterDelRes = await client.api.expenses.$get();
    const remaining = await listAfterDelRes.json();
    expect(remaining).toHaveLength(1);
  });

  it("reduces net profit and 1040-ES quarterly tax reserves in /api/stats", async () => {
    const clientRes = await client.api.clients.$post({
      json: {
        name: "Acme Corp",
        email: "billing@acme.test",
        defaultRateCents: 20000,
        paymentTermsDays: 30,
      },
    });
    if (clientRes.status !== 201) {
      throw new Error("Expected 201");
    }
    const createdClient = await clientRes.json();

    // Paid invoice in Q2 (April 2026) for $2,000.00
    const invRes = await client.api.invoices.$post({
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2026-010",
        status: "paid",
        issueDate: "2026-04-01",
        dueDate: "2026-05-01",
        paidDate: "2026-04-10",
        taxRateBps: 3000,
        lineItems: [
          { description: "Consulting", quantity: 10, unitPriceCents: 20000 },
        ],
      },
    });
    expect(invRes.status).toBe(201);

    // Deductible Q2 expense for $500.00 (100% business use)
    const expRes = await client.api.expenses.$post({
      json: {
        vendor: "Apple",
        description: "Development monitor",
        category: "equipment",
        expenseDate: "2026-04-20",
        amountCents: 50000,
        businessUseBps: 10000,
      },
    });
    expect(expRes.status).toBe(201);

    const statsRes = await client.api.stats.$get({
      query: { year: "2026" },
    });
    expect(statsRes.status).toBe(200);
    const stats = await statsRes.json();

    // Collected: $2,000 | Deductible Expenses: $500 | Net Profit: $1,500
    // Tax Reserve (30% of $1,500): $450 | Safe to Spend ($2,000 - $500 - $450): $1,050
    expect(stats.summary.totalCollectedCents).toBe(200000);
    expect(stats.summary.totalDeductibleExpensesCents).toBe(50000);
    expect(stats.summary.netProfitCents).toBe(150000);
    expect(stats.summary.taxReserveCents).toBe(45000);
    expect(stats.summary.safeToSpendCents).toBe(105000);

    const q2 = stats.irsQuarters.find(q => q.quarter === "Q2");
    expect(q2?.collectedCents).toBe(200000);
    expect(q2?.deductibleExpensesCents).toBe(50000);
    expect(q2?.netProfitCents).toBe(150000);
    expect(q2?.taxReserveCents).toBe(45000);

    expect(stats.byExpenseCategory).toEqual([
      { category: "equipment", deductibleCents: 50000 },
    ]);
  });
  it("exports a downloadable Schedule C CSV for the requested tax year", async () => {
    const clientRes = await client.api.clients.$post({
      json: {
        name: "Acme Corp",
        email: "billing@acme.test",
        defaultRateCents: 20000,
        paymentTermsDays: 30,
      },
    });
    if (clientRes.status !== 201) {
      throw new Error("Expected 201");
    }
    const createdClient = await clientRes.json();

    await client.api.invoices.$post({
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2026-099",
        status: "paid",
        issueDate: "2026-06-01",
        dueDate: "2026-07-01",
        paidDate: "2026-06-15",
        taxRateBps: 3000,
        lineItems: [
          { description: "Sprint Work", quantity: 10, unitPriceCents: 20000 },
        ],
      },
    });

    await client.api.expenses.$post({
      json: {
        vendor: "Linear",
        description: "Issue tracker",
        category: "software",
        expenseDate: "2026-06-20",
        amountCents: 10000,
        businessUseBps: 10000,
      },
    });

    const exportRes = await client.api.stats.export.$get({
      query: { year: "2026" },
    });

    expect(exportRes.status).toBe(200);
    expect(exportRes.headers.get("content-type")).toContain("text/csv");
    expect(exportRes.headers.get("content-disposition")).toContain("sololedger-schedule-c-2026.csv");

    const csvText = await exportRes.text();
    expect(csvText).toContain("INV-2026-099,Acme Corp,2000.00");
    expect(csvText).toContain("2026-06-20,Q3,Linear,software,Issue tracker,100.00,100.00,100.00");
  });
});
