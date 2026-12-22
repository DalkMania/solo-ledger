import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/libsql/migrator";
import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { createDb } from "../../db/index.js";
import { createFakeServices } from "../../test/fakes.js";

const migrationsFolder = fileURLToPath(new URL("../../db/migrations", import.meta.url));

describe("Invoices & 1099 Stats API", () => {
  let db: ReturnType<typeof createDb>;
  let client: ReturnType<typeof testClient<ReturnType<typeof buildApp>>>;

  beforeEach(async () => {
    db = createDb(":memory:");
    await migrate(db, { migrationsFolder });
    const services = createFakeServices();
    const app = buildApp(db, services);
    client = testClient(app);
  });

  it("creates an invoice, calculates tax reserve, and updates 1099 stats when paid", async () => {
    const clientRes = await client.api.clients.$post({
      json: {
        name: "Acme Corp",
        email: "billing@acme.test",
        defaultRateCents: 15000,
        paymentTermsDays: 30,
      },
    });
    if (clientRes.status !== 201) throw new Error("Expected 201");
    const createdClient = await clientRes.json();

    const invRes = await client.api.invoices.$post({
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2026-001",
        status: "sent",
        issueDate: "2026-03-15",
        dueDate: "2026-04-14",
        taxRateBps: 3000,
        lineItems: [{ description: "Backend API Sprint", quantity: 10, unitPriceCents: 15000 }],
      },
    });
    expect(invRes.status).toBe(201);
    if (invRes.status !== 201) throw new Error("Expected 201");
    const invoice = await invRes.json();

    expect(invoice.subtotalCents).toBe(150000);
    expect(invoice.taxReserveCents).toBe(45000);

    // Before payment: billed = $1,500, collected = $0
    const statsBeforeRes = await client.api.stats.$get({ query: { year: "2026" } });
    const statsBefore = await statsBeforeRes.json();
    expect(statsBefore.summary.totalBilledCents).toBe(150000);
    expect(statsBefore.summary.totalCollectedCents).toBe(0);

    // Mark paid in April -> falls into IRS Q2 (Apr 1 – May 31)
    const payRes = await client.api.invoices[":id"].status.$patch({
      param: { id: invoice.id },
      json: { status: "paid", paidDate: "2026-04-10" },
    });
    expect(payRes.status).toBe(200);

    const statsAfterRes = await client.api.stats.$get({ query: { year: "2026" } });
    const statsAfter = await statsAfterRes.json();
    expect(statsAfter.summary.totalCollectedCents).toBe(150000);
    expect(statsAfter.summary.taxReserveCents).toBe(45000);
    expect(statsAfter.summary.safeToSpendCents).toBe(105000);
    expect(statsAfter.irsQuarters.find((q) => q.quarter === "Q2")?.taxReserveCents).toBe(45000);
  });
});
