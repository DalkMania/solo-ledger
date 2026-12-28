import { migrate } from "drizzle-orm/libsql/migrator";
import { testClient } from "hono/testing";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";

import { buildApp } from "../../app.js";
import { createDb } from "../../db/index.js";
import { createFakeServices } from "../../test/fakes.js";

const migrationsFolder = fileURLToPath(new URL("../../db/migrations", import.meta.url));

describe("invoices & 1099 Stats API", () => {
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

  it("creates an invoice, calculates tax reserve, and updates 1099 stats when paid", async () => {
    const clientRes = await client.api.clients.$post({
      json: {
        name: "Acme Corp",
        email: "billing@acme.test",
        defaultRateCents: 15000,
        paymentTermsDays: 30,
      },
    });
    if (clientRes.status !== 201)
      throw new Error("Expected 201");
    const createdClient = await clientRes.json();

    const invRes = await client.api.invoices.$post({
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2026-001",
        status: "sent",
        issueDate: "2026-03-15",
        dueDate: "2026-04-14",
        taxRateBps: 3000,
        lineItems: [
          { description: "Backend API Sprint", quantity: 10, unitPriceCents: 15000 },
        ],
      },
    });
    expect(invRes.status).toBe(201);
    if (invRes.status !== 201)
      throw new Error("Expected 201");
    const invoice = await invRes.json();

    expect(invoice.subtotalCents).toBe(150000);
    expect(invoice.taxReserveCents).toBe(45000);

    // Before payment: billed = $1,500, collected = $0
    const statsBeforeRes = await client.api.stats.$get({
      query: { year: "2026" },
    });
    const statsBefore = await statsBeforeRes.json();
    expect(statsBefore.summary.totalBilledCents).toBe(150000);
    expect(statsBefore.summary.totalCollectedCents).toBe(0);

    // Mark paid in April -> falls into IRS Q2 (Apr 1 – May 31)
    const payRes = await client.api.invoices[":id"].status.$patch({
      param: { id: invoice.id },
      json: { status: "paid", paidDate: "2026-04-10" },
    });
    expect(payRes.status).toBe(200);

    const statsAfterRes = await client.api.stats.$get({
      query: { year: "2026" },
    });
    const statsAfter = await statsAfterRes.json();
    expect(statsAfter.summary.totalCollectedCents).toBe(150000);
    expect(statsAfter.summary.taxReserveCents).toBe(45000);
    expect(statsAfter.summary.safeToSpendCents).toBe(105000);
    expect(statsAfter.irsQuarters.find(q => q.quarter === "Q2")?.taxReserveCents).toBe(45000);
  });

  it("generates a Google Doc + local PDF with structured line items", async () => {
    const clientRes = await client.api.clients.$post({
      json: {
        name: "Globex Corp",
        email: "ap@globex.test",
        company: "Globex",
        defaultRateCents: 20000,
        paymentTermsDays: 15,
      },
    });
    if (clientRes.status !== 201)
      throw new Error("Expected 201");
    const createdClient = await clientRes.json();

    const invRes = await client.api.invoices.$post({
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2026-002",
        status: "draft",
        issueDate: "2026-05-01",
        dueDate: "2026-05-16",
        taxRateBps: 3000,
        notes: "Thank you for your business",
        lineItems: [
          { description: "System Architecture", quantity: 5, unitPriceCents: 20000 },
        ],
      },
    });
    if (invRes.status !== 201)
      throw new Error("Expected 201");
    const invoice = await invRes.json();

    const pdfRes = await client.api.invoices[":id"]["generate-pdf"].$post({
      param: { id: invoice.id },
    });

    expect(pdfRes.status).toBe(200);
    if (pdfRes.status !== 200)
      throw new Error("Expected 200");
    const updatedInvoice = await pdfRes.json();

    expect(updatedInvoice.googleDocId).toBe("fake-doc-INV-2026-002");
    expect(updatedInvoice.localPdfPath).toBe("/fake/invoices/INV-2026-002.pdf");

    expect(services.documentGenerator.calls).toHaveLength(1);
    expect(services.documentGenerator.calls[0]?.lineItems).toEqual([
      {
        title: "System Architecture",
        quantity: "5",
        unitPriceFormatted: "$200.00",
        amountFormatted: "$1,000.00",
      },
    ]);
    expect(services.pdfStorage.savedFiles.has("INV-2026-002.pdf")).toBe(true);
  });
  it("streams and regenerates PDFs on demand when using MemoryPdfStorage", async () => {
    const { MemoryPdfStorage } = await import("../../services/storage/memory.storage.js");
    const memoryApp = buildApp(db, {
      documentGenerator: services.documentGenerator,
      pdfStorage: new MemoryPdfStorage(),
    });
    const memoryClient = testClient(memoryApp);

    // 1. Create client + invoice + generate PDF
    const clientRes = await memoryClient.api.clients.$post({
      json: {
        name: "Acme",
        email: "ap@acme.test",
        defaultRateCents: 15000,
        paymentTermsDays: 10,
      },
    });
    if (clientRes.status !== 201)
      throw new Error("Expected 201");
    const createdClient = await clientRes.json();

    const invRes = await memoryClient.api.invoices.$post({
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2026-MEM",
        status: "sent",
        issueDate: "2026-06-01",
        dueDate: "2026-06-11",
        taxRateBps: 3000,
        lineItems: [
          { description: "Consulting", quantity: 2, unitPriceCents: 15000 },
        ],
      },
    });
    if (invRes.status !== 201)
      throw new Error("Expected 201");
    const invoice = await invRes.json();

    await memoryClient.api.invoices[":id"]["generate-pdf"].$post({
      param: { id: invoice.id },
    });

    const viewRes = await memoryApp.request(`/api/invoices/${invoice.id}/pdf`);
    expect(viewRes.status).toBe(200);
    expect(viewRes.headers.get("content-type")).toContain("application/pdf");
  });
  it("updates an unpaid invoice and recalculates totals and line items", async () => {
    const clientRes = await client.api.clients.$post({
      json: {
        name: "Editable Client",
        email: "edit@client.test",
        billingType: "hourly",
        defaultRateCents: 15000,
        paymentTermsDays: 15,
      },
    });
    if (clientRes.status !== 201)
      throw new Error("Expected 201");
    const createdClient = await clientRes.json();

    const createRes = await client.api.invoices.$post({
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2026-0050",
        status: "sent",
        issueDate: "2026-05-01",
        dueDate: "2026-05-16",
        taxRateBps: 3000,
        lineItems: [
          {
            billingType: "hourly",
            description: "Initial Scope",
            quantity: 10,
            unitPriceCents: 15000,
          },
        ],
      },
    });
    if (createRes.status !== 201)
      throw new Error("Expected 201");
    const created = await createRes.json();

    const patchRes = await client.api.invoices[":id"].$patch({
      param: { id: created.id },
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2026-0050",
        status: "sent",
        issueDate: "2026-05-01",
        dueDate: "2026-05-31",
        taxRateBps: 3000,
        paymentTerms: "Due in {{DAYS}} days",
        lineItems: [
          {
            billingType: "hourly",
            description: "Expanded Scope",
            quantity: 12,
            unitPriceCents: 15000,
          },
        ],
      },
    });

    expect(patchRes.status).toBe(200);
    if (patchRes.status !== 200)
      throw new Error("Expected 200");
    const updated = await patchRes.json();
    expect(updated.subtotalCents).toBe(180000);
    expect(updated.taxReserveCents).toBe(54000);
    expect(updated.paymentTerms).toBe("Due in 30 days");
    expect(updated.lineItems).toHaveLength(1);
    expect(updated.lineItems[0]?.description).toBe("Expanded Scope");
  });

  it("rejects edits to a paid invoice with 400 Bad Request", async () => {
    const clientRes = await client.api.clients.$post({
      json: {
        name: "Locked Client",
        email: "locked@client.test",
        billingType: "flat",
        defaultRateCents: 200000,
        paymentTermsDays: 10,
      },
    });
    if (clientRes.status !== 201)
      throw new Error("Expected 201");
    const createdClient = await clientRes.json();

    const createRes = await client.api.invoices.$post({
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2026-0051",
        status: "paid",
        issueDate: "2026-06-01",
        dueDate: "2026-06-11",
        taxRateBps: 3000,
        paidDate: "2026-06-10",
        lineItems: [
          {
            billingType: "flat",
            description: "Fixed Deliverable",
            quantity: 1,
            unitPriceCents: 200000,
          },
        ],
      },
    });
    if (createRes.status !== 201)
      throw new Error("Expected 201");
    const created = await createRes.json();

    const patchRes = await client.api.invoices[":id"].$patch({
      param: { id: created.id },
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2026-0051",
        status: "paid",
        issueDate: "2026-06-01",
        dueDate: "2026-06-11",
        taxRateBps: 3000,
        lineItems: [
          {
            billingType: "flat",
            description: "Tampered Deliverable",
            quantity: 1,
            unitPriceCents: 100000,
          },
        ],
      },
    });

    expect(patchRes.status).toBe(400);
  });
  it("sends an invoice email with attached PDF, flips draft -> sent, and stamps sentAt", async () => {
    const clientRes = await client.api.clients.$post({
      json: {
        name: "Acme Email Client",
        email: "ap@acme-email.test",
        billingType: "flat",
        defaultRateCents: 250000,
        paymentTermsDays: 15,
      },
    });
    if (clientRes.status !== 201)
      throw new Error("Expected 201");
    const createdClient = await clientRes.json();

    const invRes = await client.api.invoices.$post({
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2026-0090",
        status: "draft",
        issueDate: "2026-07-01",
        dueDate: "2026-07-16",
        taxRateBps: 3000,
        lineItems: [
          {
            billingType: "flat",
            description: "Q3 Architecture Audit",
            quantity: 1,
            unitPriceCents: 250000,
          },
        ],
      },
    });
    if (invRes.status !== 201)
      throw new Error("Expected 201");
    const created = await invRes.json();

    const sendRes = await client.api.invoices[":id"].send.$post({
      param: { id: created.id },
      json: {},
    });

    expect(sendRes.status).toBe(200);
    if (sendRes.status !== 200)
      throw new Error("Expected 200");
    const sentInvoice = await sendRes.json();
    expect(sentInvoice.status).toBe("sent");
    expect(sentInvoice.sentAt).toBeTruthy();
    expect(sentInvoice.localPdfPath).toBe("/fake/invoices/INV-2026-0090.pdf");

    expect(services.emailSender.sentEmails).toHaveLength(1);
    expect(services.emailSender.sentEmails[0]?.to).toBe("ap@acme-email.test");
    expect(services.emailSender.sentEmails[0]?.attachments?.[0]?.filename).toBe("INV-2026-0090.pdf");
  });

  it("sends a payment reminder for an unpaid invoice and rejects reminders on paid invoices", async () => {
    const clientRes = await client.api.clients.$post({
      json: {
        name: "Overdue Client",
        email: "billing@overdue.test",
        billingType: "flat",
        defaultRateCents: 120000,
        paymentTermsDays: 10,
      },
    });
    if (clientRes.status !== 201)
      throw new Error("Expected 201");
    const createdClient = await clientRes.json();

    const invRes = await client.api.invoices.$post({
      json: {
        clientId: createdClient.id,
        invoiceNumber: "INV-2026-0091",
        status: "sent",
        issueDate: "2026-07-01",
        dueDate: "2026-07-11",
        taxRateBps: 3000,
        lineItems: [
          {
            billingType: "flat",
            description: "Consulting Retainer",
            quantity: 1,
            unitPriceCents: 120000,
          },
        ],
      },
    });
    if (invRes.status !== 201)
      throw new Error("Expected 201");
    const created = await invRes.json();

    const remindRes = await client.api.invoices[":id"].remind.$post({
      param: { id: created.id },
      json: { message: "Custom polite nudge message" },
    });

    expect(remindRes.status).toBe(200);
    if (remindRes.status !== 200)
      throw new Error("Expected 200");
    const reminded = await remindRes.json();
    expect(reminded.lastReminderSentAt).toBeTruthy();
    expect(services.emailSender.sentEmails[0]?.text).toBe("Custom polite nudge message");

    // Mark paid -> reminder should now fail with 400
    await client.api.invoices[":id"].status.$patch({
      param: { id: created.id },
      json: { status: "paid", paidDate: "2026-07-15" },
    });

    const blockedRemindRes = await client.api.invoices[":id"].remind.$post({
      param: { id: created.id },
      json: {},
    });
    expect(blockedRemindRes.status).toBe(400);
  });
});
