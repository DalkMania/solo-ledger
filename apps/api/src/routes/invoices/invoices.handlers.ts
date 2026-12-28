import type { RouteHandler } from "@hono/zod-openapi";

import {
  calculateLineTotalCents,
  calculateSubtotalCents,
  calculateTaxReserveCents,
  resolveInvoiceTemplateText,
} from "@solo-ledger/shared";
import { eq } from "drizzle-orm";
import * as HttpStatusCodes from "stoker/http-status-codes";

import type { AppBindings } from "../../lib/create-app.js";
import type {
  CreateInvoiceRoute,
  GeneratePdfRoute,
  GetOneInvoiceRoute,
  ListInvoicesRoute,
  RemindInvoiceRoute,
  SendInvoiceRoute,
  UpdateInvoiceRoute,
  UpdateInvoiceStatusRoute,
} from "./invoices.routes.js";

import { clients, invoiceLineItems, invoices, settings } from "../../db/schema";
import { formatCurrency } from "../../lib/format";

export const list: RouteHandler<ListInvoicesRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const rows = await db.query.invoices.findMany({
    with: {
      client: true,
      lineItems: {
        orderBy: (fields, { asc }) => [
          asc(fields.sortOrder),
        ],
      },
    },
    orderBy: (fields, { desc }) => [
      desc(fields.issueDate),
    ],
  });

  return c.json(rows, HttpStatusCodes.OK);
};

export const create: RouteHandler<CreateInvoiceRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const payload = c.req.valid("json");

  const [userSettings, clientExists] = await Promise.all([
    db.query.settings.findFirst({
      where: eq(settings.id, "default"),
    }),
    db.query.clients.findFirst({
      where: eq(clients.id, payload.clientId),
    }),
  ]);

  if (!clientExists) {
    return c.json({ message: "Client not found" }, HttpStatusCodes.NOT_FOUND);
  }

  const taxRateBps = payload.taxRateBps ?? userSettings?.defaultTaxRateBps ?? 3000;

  // Cascade: Invoice payload -> Client default -> Settings global default
  const rawPaymentInstructions
    = payload.paymentInstructions
      ?? clientExists.paymentInstructions
      ?? userSettings?.paymentInstructions
      ?? null;

  const rawPaymentTerms
    = payload.paymentTerms
      ?? clientExists.paymentTerms
      ?? userSettings?.defaultPaymentTerms
      ?? null;

  const templateContext = {
    issueDate: payload.issueDate,
    dueDate: payload.dueDate,
    invoiceNumber: payload.invoiceNumber,
  };

  const resolvedPaymentInstructions = rawPaymentInstructions
    ? resolveInvoiceTemplateText(rawPaymentInstructions, templateContext)
    : null;

  const resolvedPaymentTerms = rawPaymentTerms
    ? resolveInvoiceTemplateText(rawPaymentTerms, templateContext)
    : null;

  const computedItems = payload.lineItems.map((item, idx) => {
    const billingType = item.billingType ?? "hourly";
    const normalizedQuantity = billingType === "flat"
      ? 1
      : item.quantity;

    return {
      billingType,
      description: item.description,
      quantity: normalizedQuantity,
      unitPriceCents: item.unitPriceCents,
      lineTotalCents: calculateLineTotalCents({
        quantity: normalizedQuantity,
        unitPriceCents: item.unitPriceCents,
      }),
      sortOrder: item.sortOrder ?? idx,
    };
  });

  const subtotalCents = calculateSubtotalCents(computedItems);
  const taxReserveCents = calculateTaxReserveCents(subtotalCents, taxRateBps);

  const createdId = await db.transaction(async (tx) => {
    const [insertedInvoice] = await tx
      .insert(invoices)
      .values({
        clientId: payload.clientId,
        invoiceNumber: payload.invoiceNumber,
        status: payload.status ?? "draft",
        issueDate: payload.issueDate,
        dueDate: payload.dueDate,
        paidDate: payload.paidDate ?? null,
        subtotalCents,
        taxRateBps,
        taxReserveCents,
        paymentInstructions: resolvedPaymentInstructions,
        paymentTerms: resolvedPaymentTerms,
        notes: payload.notes ?? null,
      })
      .returning();

    if (!insertedInvoice) {
      throw new Error("Failed to insert invoice");
    }

    await tx.insert(invoiceLineItems).values(
      computedItems.map(item => ({
        ...item,
        invoiceId: insertedInvoice.id,
      })),
    );

    return insertedInvoice.id;
  });

  const fullInvoice = await db.query.invoices.findFirst({
    where: eq(invoices.id, createdId),
    with: {
      client: true,
      lineItems: {
        orderBy: (fields, { asc }) => [
          asc(fields.sortOrder),
        ],
      },
    },
  });

  if (!fullInvoice) {
    throw new Error("Created invoice could not be loaded");
  }

  return c.json(fullInvoice, HttpStatusCodes.CREATED);
};

export const getOne: RouteHandler<GetOneInvoiceRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const { id } = c.req.valid("param");

  const invoice = await db.query.invoices.findFirst({
    where: eq(invoices.id, id),
    with: {
      client: true,
      lineItems: {
        orderBy: (fields, { asc }) => [
          asc(fields.sortOrder),
        ],
      },
    },
  });

  if (!invoice) {
    return c.json({ message: "Invoice not found" }, HttpStatusCodes.NOT_FOUND);
  }

  return c.json(invoice, HttpStatusCodes.OK);
};

export const updateStatus: RouteHandler<UpdateInvoiceStatusRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const { id } = c.req.valid("param");
  const { status, paidDate } = c.req.valid("json");

  const resolvedPaidDate = status === "paid"
    ? (paidDate ?? new Date().toISOString().slice(0, 10))
    : null;

  const [updated] = await db
    .update(invoices)
    .set({ status, paidDate: resolvedPaidDate })
    .where(eq(invoices.id, id))
    .returning();

  if (!updated) {
    return c.json({ message: "Invoice not found" }, HttpStatusCodes.NOT_FOUND);
  }

  const fullInvoice = await db.query.invoices.findFirst({
    where: eq(invoices.id, updated.id),
    with: {
      client: true,
      lineItems: {
        orderBy: (fields, { asc }) => [
          asc(fields.sortOrder),
        ],
      },
    },
  });

  if (!fullInvoice) {
    throw new Error("Updated invoice could not be loaded");
  }

  return c.json(fullInvoice, HttpStatusCodes.OK);
};

export async function renderInvoicePdfBuffer(
  db: AppBindings["Variables"]["db"],
  documentGenerator: AppBindings["Variables"]["services"]["documentGenerator"],
  invoice: {
    invoiceNumber: string;
    issueDate: string;
    dueDate: string;
    subtotalCents: number;
    paymentInstructions: string | null;
    paymentTerms: string | null;
    client: {
      name: string;
      company: string | null;
      email: string;
      addressLine1: string | null;
      city: string | null;
      state: string | null;
      postalCode: string | null;
    };
    lineItems: Array<{
      description: string;
      quantity: number;
      unitPriceCents: number;
      lineTotalCents: number;
    }>;
  },
) {
  const userSettings = await db.query.settings.findFirst({
    where: eq(settings.id, "default"),
  });

  return documentGenerator.generateInvoicePdf({
    invoiceNumber: invoice.invoiceNumber,
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    senderName: userSettings?.fullName ?? "",
    senderCompany: userSettings?.company ?? null,
    senderEmail: userSettings?.email ?? "",
    senderPhone: userSettings?.phone ?? null,
    senderTaxId: userSettings?.taxId ?? null,
    senderAddressLine1: userSettings?.addressLine1 ?? null,
    senderCity: userSettings?.city ?? null,
    senderState: userSettings?.state ?? null,
    senderZip: userSettings?.postalCode ?? null,
    paymentInstructions: invoice.paymentInstructions ?? userSettings?.paymentInstructions ?? null,
    paymentTerms: invoice.paymentTerms ?? userSettings?.defaultPaymentTerms ?? null,
    clientName: invoice.client.name,
    clientCompany: invoice.client.company,
    clientEmail: invoice.client.email,
    clientAddressLine1: invoice.client.addressLine1,
    clientCity: invoice.client.city,
    clientState: invoice.client.state,
    clientZip: invoice.client.postalCode,
    lineItems: invoice.lineItems.map(item => ({
      title: item.description,
      quantity: String(item.quantity),
      unitPriceFormatted: formatCurrency(item.unitPriceCents),
      amountFormatted: formatCurrency(item.lineTotalCents),
    })),
    subtotalFormatted: formatCurrency(invoice.subtotalCents),
    totalFormatted: formatCurrency(invoice.subtotalCents),
  });
}

export const generatePdf: RouteHandler<GeneratePdfRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const { documentGenerator, pdfStorage } = c.get("services");
  const { id } = c.req.valid("param");

  const invoice = await db.query.invoices.findFirst({
    where: eq(invoices.id, id),
    with: {
      client: true,
      lineItems: {
        orderBy: (fields, { asc }) => [
          asc(fields.sortOrder),
        ],
      },
    },
  });

  if (!invoice) {
    return c.json({ message: "Invoice not found" }, HttpStatusCodes.NOT_FOUND);
  }

  const { googleDocId, pdfBuffer } = await renderInvoicePdfBuffer(db, documentGenerator, invoice);

  const localPdfPath = await pdfStorage.savePdf(`${invoice.invoiceNumber}.pdf`, pdfBuffer);

  await db.update(invoices).set({ googleDocId, localPdfPath }).where(eq(invoices.id, invoice.id));

  const updated = await db.query.invoices.findFirst({
    where: eq(invoices.id, invoice.id),
    with: {
      client: true,
      lineItems: {
        orderBy: (fields, { asc }) => [
          asc(fields.sortOrder),
        ],
      },
    },
  });

  if (!updated) {
    throw new Error("Failed to reload invoice after PDF generation");
  }

  return c.json(updated, HttpStatusCodes.OK);
};

export const update: RouteHandler<UpdateInvoiceRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const { id } = c.req.valid("param");
  const payload = c.req.valid("json");

  const [existingInvoice, clientExists] = await Promise.all([
    db.query.invoices.findFirst({
      where: eq(invoices.id, id),
    }),
    db.query.clients.findFirst({
      where: eq(clients.id, payload.clientId),
    }),
  ]);

  if (!existingInvoice) {
    return c.json({ message: "Invoice not found" }, HttpStatusCodes.NOT_FOUND);
  }
  if (!clientExists) {
    return c.json({ message: "Client not found" }, HttpStatusCodes.NOT_FOUND);
  }
  if (existingInvoice.status === "paid") {
    return c.json({ message: "Paid invoices cannot be edited" }, HttpStatusCodes.BAD_REQUEST);
  }

  const taxRateBps = payload.taxRateBps ?? existingInvoice.taxRateBps;
  const templateContext = {
    issueDate: payload.issueDate,
    dueDate: payload.dueDate,
    invoiceNumber: payload.invoiceNumber,
  };

  const resolvedPaymentInstructions = payload.paymentInstructions
    ? resolveInvoiceTemplateText(payload.paymentInstructions, templateContext)
    : null;

  const resolvedPaymentTerms = payload.paymentTerms
    ? resolveInvoiceTemplateText(payload.paymentTerms, templateContext)
    : null;

  const computedItems = payload.lineItems.map((item, idx) => {
    const billingType = item.billingType ?? "hourly";
    const normalizedQuantity = billingType === "flat"
      ? 1
      : item.quantity;

    return {
      billingType,
      description: item.description,
      quantity: normalizedQuantity,
      unitPriceCents: item.unitPriceCents,
      lineTotalCents: calculateLineTotalCents({
        quantity: normalizedQuantity,
        unitPriceCents: item.unitPriceCents,
      }),
      sortOrder: item.sortOrder ?? idx,
    };
  });

  const subtotalCents = calculateSubtotalCents(computedItems);
  const taxReserveCents = calculateTaxReserveCents(subtotalCents, taxRateBps);

  await db.transaction(async (tx) => {
    await tx
      .update(invoices)
      .set({
        clientId: payload.clientId,
        invoiceNumber: payload.invoiceNumber,
        issueDate: payload.issueDate,
        dueDate: payload.dueDate,
        paidDate: payload.paidDate ?? existingInvoice.paidDate,
        subtotalCents,
        taxRateBps,
        taxReserveCents,
        paymentInstructions: resolvedPaymentInstructions,
        paymentTerms: resolvedPaymentTerms,
        notes: payload.notes ?? null,
      })
      .where(eq(invoices.id, id));

    await tx.delete(invoiceLineItems).where(eq(invoiceLineItems.invoiceId, id));
    await tx.insert(invoiceLineItems).values(
      computedItems.map(item => ({
        ...item,
        invoiceId: id,
      })),
    );
  });

  const fullInvoice = await db.query.invoices.findFirst({
    where: eq(invoices.id, id),
    with: {
      client: true,
      lineItems: {
        orderBy: (fields, { asc }) => [
          asc(fields.sortOrder),
        ],
      },
    },
  });

  if (!fullInvoice) {
    throw new Error("Updated invoice could not be loaded");
  }

  return c.json(fullInvoice, HttpStatusCodes.OK);
};

async function ensureInvoicePdfBuffer(
  db: AppBindings["Variables"]["db"],
  services: AppBindings["Variables"]["services"],
  invoice: NonNullable<Awaited<ReturnType<typeof db.query.invoices.findFirst>>> & {
    client: NonNullable<Awaited<ReturnType<typeof db.query.clients.findFirst>>>;
    lineItems: Array<{ description: string; quantity: number; unitPriceCents: number; lineTotalCents: number }>;
  },
) {
  if (invoice.localPdfPath) {
    const existingBuffer = await services.pdfStorage.readPdf(invoice.localPdfPath);
    if (existingBuffer) {
      return existingBuffer;
    }
  }
  const { googleDocId, pdfBuffer } = await renderInvoicePdfBuffer(db, services.documentGenerator, invoice);
  const localPdfPath = await services.pdfStorage.savePdf(`${invoice.invoiceNumber}.pdf`, pdfBuffer);
  await db.update(invoices).set({ googleDocId, localPdfPath }).where(eq(invoices.id, invoice.id));
  return pdfBuffer;
}

export const send: RouteHandler<SendInvoiceRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const services = c.get("services");
  const { id } = c.req.valid("param");
  const payload = c.req.valid("json");

  if (!services.emailSender) {
    return c.json({ message: "Email sender is not configured" }, HttpStatusCodes.BAD_REQUEST);
  }

  const invoice = await db.query.invoices.findFirst({
    where: eq(invoices.id, id),
    with: {
      client: true,
      lineItems: {
        orderBy: (fields, { asc }) => [
          asc(fields.sortOrder),
        ],
      },
    },
  });

  if (!invoice) {
    return c.json({ message: "Invoice not found" }, HttpStatusCodes.NOT_FOUND);
  }

  const pdfBuffer = await ensureInvoicePdfBuffer(db, services, invoice);
  const recipient = payload.to ?? invoice.client.email;
  const subject = payload.subject ?? `Invoice ${invoice.invoiceNumber} (${formatCurrency(invoice.subtotalCents)})`;
  const text = payload.message ?? [
    `Hi ${invoice.client.name},`,
    "",
    `Please find attached invoice ${invoice.invoiceNumber} for ${formatCurrency(invoice.subtotalCents)}, due on ${invoice.dueDate}.`,
    invoice.paymentInstructions
      ? `\nPayment Instructions:\n${invoice.paymentInstructions}`
      : "",
  ].filter(Boolean).join("\n");

  await services.emailSender.sendEmail({
    to: recipient,
    subject,
    text,
    attachments: [
      { filename: `${invoice.invoiceNumber}.pdf`, content: pdfBuffer },
    ],
  });

  const nextStatus = invoice.status === "draft"
    ? "sent"
    : invoice.status;
  await db
    .update(invoices)
    .set({
      status: nextStatus,
      sentAt: new Date().toISOString(),
    })
    .where(eq(invoices.id, id));

  const updated = await db.query.invoices.findFirst({
    where: eq(invoices.id, id),
    with: {
      client: true,
      lineItems: {
        orderBy: (fields, { asc }) => [
          asc(fields.sortOrder),
        ],
      },
    },
  });

  if (!updated) {
    throw new Error("Updated invoice could not be loaded");
  }

  return c.json(updated, HttpStatusCodes.OK);
};

export const remind: RouteHandler<RemindInvoiceRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const services = c.get("services");
  const { id } = c.req.valid("param");
  const payload = c.req.valid("json");

  if (!services.emailSender) {
    return c.json({ message: "Email sender is not configured" }, HttpStatusCodes.BAD_REQUEST);
  }

  const invoice = await db.query.invoices.findFirst({
    where: eq(invoices.id, id),
    with: {
      client: true,
      lineItems: {
        orderBy: (fields, { asc }) => [
          asc(fields.sortOrder),
        ],
      },
    },
  });

  if (!invoice) {
    return c.json({ message: "Invoice not found" }, HttpStatusCodes.NOT_FOUND);
  }

  if (invoice.status === "paid") {
    return c.json({ message: "Cannot send a reminder for a paid invoice" }, HttpStatusCodes.BAD_REQUEST);
  }

  const pdfBuffer = await ensureInvoicePdfBuffer(db, services, invoice);
  const recipient = payload.to ?? invoice.client.email;
  const subject = payload.subject ?? `Reminder: Invoice ${invoice.invoiceNumber} (Due ${invoice.dueDate})`;
  const text = payload.message ?? [
    `Hi ${invoice.client.name},`,
    "",
    `This is a friendly reminder regarding invoice ${invoice.invoiceNumber} for ${formatCurrency(invoice.subtotalCents)}, which was due on ${invoice.dueDate}.`,
    invoice.paymentInstructions
      ? `\nPayment Instructions:\n${invoice.paymentInstructions}`
      : "",
  ].filter(Boolean).join("\n");

  await services.emailSender.sendEmail({
    to: recipient,
    subject,
    text,
    attachments: [
      { filename: `${invoice.invoiceNumber}.pdf`, content: pdfBuffer },
    ],
  });

  await db
    .update(invoices)
    .set({
      lastReminderSentAt: new Date().toISOString(),
    })
    .where(eq(invoices.id, id));

  const updated = await db.query.invoices.findFirst({
    where: eq(invoices.id, id),
    with: {
      client: true,
      lineItems: {
        orderBy: (fields, { asc }) => [
          asc(fields.sortOrder),
        ],
      },
    },
  });

  if (!updated) {
    throw new Error("Updated invoice could not be loaded");
  }

  return c.json(updated, HttpStatusCodes.OK);
};
