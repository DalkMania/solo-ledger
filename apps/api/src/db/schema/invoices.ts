import { z } from "@hono/zod-openapi";
import { BILLING_TYPES, INVOICE_STATUSES } from "@solo-ledger/shared";
import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";

import { clients } from "./clients.js";

export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const invoices = sqliteTable(
  "invoices",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    clientId: text("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "restrict" }),
    invoiceNumber: text("invoice_number").notNull().unique(),
    status: text("status", { enum: INVOICE_STATUSES }).notNull().default("draft"),
    issueDate: text("issue_date").notNull(), // YYYY-MM-DD
    dueDate: text("due_date").notNull(), // YYYY-MM-DD
    paidDate: text("paid_date"), // YYYY-MM-DD (determines 1099 tax year & IRS quarter)
    subtotalCents: integer("subtotal_cents").notNull(),
    taxRateBps: integer("tax_rate_bps").notNull().default(3000), // 3000 bps = 30.00%
    taxReserveCents: integer("tax_reserve_cents").notNull(),
    paymentInstructions: text("payment_instructions"),
    paymentTerms: text("payment_terms"),
    notes: text("notes"),
    googleDocId: text("google_doc_id"),
    localPdfPath: text("local_pdf_path"),
    sentAt: text("sent_at"), // ISO timestamp when initial invoice email was sent
    lastReminderSentAt: text("last_reminder_sent_at"), // ISO timestamp of latest overdue nudge
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`)
      .$onUpdate(() => new Date().toISOString()),
  },
  table => [
    index("invoices_client_id_idx").on(table.clientId),
    index("invoices_status_paid_date_idx").on(table.status, table.paidDate),
    index("invoices_status_due_date_idx").on(table.status, table.dueDate),
  ],
);

export const invoiceLineItems = sqliteTable(
  "invoice_line_items",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    invoiceId: text("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    billingType: text("billing_type", { enum: BILLING_TYPES }).notNull().default("hourly"),
    description: text("description").notNull(),
    quantity: real("quantity").notNull(),
    unitPriceCents: integer("unit_price_cents").notNull(),
    lineTotalCents: integer("line_total_cents").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  table => [
    index("invoice_line_items_invoice_id_idx").on(table.invoiceId),
  ],
);

export const selectLineItemSchema = createSelectSchema(invoiceLineItems);
export const insertLineItemSchema = createInsertSchema(invoiceLineItems, {
  billingType: z.enum(BILLING_TYPES).optional(),
  description: z.string().min(1),
  quantity: z.number().positive(),
  unitPriceCents: z.int().nonnegative(),
}).omit({
  id: true,
  invoiceId: true,
  lineTotalCents: true,
});

export const selectInvoiceSchema = createSelectSchema(invoices).extend({
  lineItems: z.array(selectLineItemSchema).optional(),
});

export const insertInvoiceSchema = createInsertSchema(invoices, {
  invoiceNumber: z.string().min(1),
  issueDate: z.iso.date(),
  dueDate: z.iso.date(),
  paidDate: z.iso.date().nullable().optional(),
  taxRateBps: z.int().min(0).max(10_000),
  paymentInstructions: z.string().max(2000).nullable().optional(),
  paymentTerms: z.string().max(2000).nullable().optional(),
})
  .omit({
    id: true,
    subtotalCents: true,
    taxReserveCents: true,
    googleDocId: true,
    localPdfPath: true,
    sentAt: true,
    lastReminderSentAt: true,
    createdAt: true,
    updatedAt: true,
  })
  .extend({
    lineItems: z.array(insertLineItemSchema).min(1),
  });
