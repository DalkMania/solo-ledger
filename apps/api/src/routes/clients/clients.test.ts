import { migrate } from "drizzle-orm/libsql/migrator";
import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { buildApp } from "../../app.js";
import { createDb } from "../../db/index.js";
import { createFakeServices } from "../../test/fakes.js";

describe("clients API", () => {
  let db: ReturnType<typeof createDb>;
  let client: ReturnType<typeof testClient<ReturnType<typeof buildApp>>>;

  beforeEach(async () => {
    db = createDb(":memory:");
    await migrate(db, { migrationsFolder: "./src/db/migrations" });
    const services = createFakeServices();
    const app = buildApp(db, services);
    client = testClient(app);
  });

  it("creates and retrieves a client", async () => {
    const createRes = await client.api.clients.$post({
      json: {
        name: "Jane Doe",
        email: "jane@acme.test",
        company: "Acme Corp",
        defaultRateCents: 15000,
        paymentTermsDays: 30,
      },
    });

    expect(createRes.status).toBe(201);
    if (createRes.status !== 201) {
      throw new Error("Expected 201 Created response");
    }

    const created = await createRes.json();
    expect(created.name).toBe("Jane Doe");
    expect(created.defaultRateCents).toBe(15000);

    const listRes = await client.api.clients.$get();
    expect(listRes.status).toBe(200);
    const list = await listRes.json();
    expect(list).toHaveLength(1);
  });

  it("returns 422 on invalid email payload", async () => {
    const res = await client.api.clients.$post({
      json: {
        name: "Bad Client",
        email: "not-an-email",
        defaultRateCents: 10000,
        paymentTermsDays: 15,
      },
    });

    expect(res.status).toBe(422);
  });

  it("updates a client via PATCH and returns 404 for unknown IDs", async () => {
    const createRes = await client.api.clients.$post({
      json: {
        name: "Linear Inc",
        email: "ap@linear.test",
        defaultRateCents: 20000,
        paymentTermsDays: 15,
      },
    });
    if (createRes.status !== 201) {
      throw new Error("Expected 201");
    }
    const created = await createRes.json();

    const patchRes = await client.api.clients[":id"].$patch({
      param: { id: created.id },
      json: { defaultRateCents: 22500 },
    });
    expect(patchRes.status).toBe(200);
    if (patchRes.status !== 200) {
      throw new Error("Expected 200");
    }
    const patched = await patchRes.json();
    expect(patched.defaultRateCents).toBe(22500);

    const missingRes = await client.api.clients[":id"].$get({
      param: { id: "00000000-0000-0000-0000-000000000000" },
    });
    expect(missingRes.status).toBe(404);
  });

  it("cascades client payment instructions and resolves {{DAYS}} / {{INVOICE_NUMBER}} on new invoices", async () => {
    const createClientRes = await client.api.clients.$post({
      json: {
        name: "Stripe",
        email: "billing@stripe.test",
        defaultRateCents: 18000,
        paymentTermsDays: 30,
        paymentInstructions: "ACH Ref: {{INVOICE_NUMBER}}",
        paymentTerms: "Payment is due within {{DAYS}} days from issue date.",
      },
    });
    if (createClientRes.status !== 201) {
      throw new Error("Expected 201");
    }
    const createdClient = await createClientRes.json();

    const invRes = await client.api.invoices.$post({
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2026-042",
        status: "draft",
        issueDate: "2026-08-01",
        dueDate: "2026-08-31",
        taxRateBps: 3000,
        lineItems: [
          { description: "API Integration", quantity: 5, unitPriceCents: 18000 },
        ],
      },
    });

    expect(invRes.status).toBe(201);
    if (invRes.status !== 201) {
      throw new Error("Expected 201");
    }
    const invoice = await invRes.json();

    expect(invoice.paymentInstructions).toBe("ACH Ref: INV-2026-042");
    expect(invoice.paymentTerms).toBe("Payment is due within 30 days from issue date.");
  });
});
