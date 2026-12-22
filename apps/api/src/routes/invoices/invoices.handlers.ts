import { eq } from "drizzle-orm";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { calculateLineTotalCents, calculateSubtotalCents, calculateTaxReserveCents } from "@solo-ledger/shared";
import type { RouteHandler } from "@hono/zod-openapi";
import type { AppBindings } from "../../lib/create-app.js";
import { clients, invoiceLineItems, invoices } from "../../db/schema";
import type {
  CreateInvoiceRoute,
  GetOneInvoiceRoute,
  ListInvoicesRoute,
  UpdateInvoiceStatusRoute,
} from "./invoices.routes.js";

export const list: RouteHandler<ListInvoicesRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const rows = await db.query.invoices.findMany({
    with: {
      client: true,
      lineItems: {
        orderBy: (fields, { asc }) => [asc(fields.sortOrder)],
      },
    },
    orderBy: (fields, { desc }) => [desc(fields.issueDate)],
  });

  return c.json(rows, HttpStatusCodes.OK);
};

export const create: RouteHandler<CreateInvoiceRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const payload = c.req.valid("json");

  const clientExists = await db.query.clients.findFirst({
    where: eq(clients.id, payload.clientId),
  });

  if (!clientExists) {
    return c.json({ message: "Client not found" }, HttpStatusCodes.NOT_FOUND);
  }

  const taxRateBps = payload.taxRateBps ?? 3000;
  const computedItems = payload.lineItems.map((item, idx) => ({
    description: item.description,
    quantity: item.quantity,
    unitPriceCents: item.unitPriceCents,
    lineTotalCents: calculateLineTotalCents(item),
    sortOrder: item.sortOrder ?? idx,
  }));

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
        notes: payload.notes ?? null,
      })
      .returning();

    if (!insertedInvoice) {
      throw new Error("Failed to insert invoice");
    }

    await tx.insert(invoiceLineItems).values(
      computedItems.map((item) => ({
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
        orderBy: (fields, { asc }) => [asc(fields.sortOrder)],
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
        orderBy: (fields, { asc }) => [asc(fields.sortOrder)],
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

  // Default paidDate to today (YYYY-MM-DD) when marking paid without an explicit date
  const resolvedPaidDate = status === "paid" ? (paidDate ?? new Date().toISOString().slice(0, 10)) : null;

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
        orderBy: (fields, { asc }) => [asc(fields.sortOrder)],
      },
    },
  });

  if (!fullInvoice) {
    throw new Error("Updated invoice could not be loaded");
  }

  return c.json(fullInvoice, HttpStatusCodes.OK);
};
