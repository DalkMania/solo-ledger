import { z } from "@hono/zod-openapi";
import { BILLING_TYPES, EXPENSE_CATEGORIES, INVOICE_STATUSES } from "@solo-ledger/shared";
import { relations, sql } from "drizzle-orm";
import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";

export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];
export type BillingType = (typeof BILLING_TYPES)[number];

export const clients = sqliteTable("clients", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  email: text("email").notNull(),
  company: text("company"),
  addressLine1: text("address_line_1"),
  city: text("city"),
  state: text("state"),
  postalCode: text("postal_code"),
  billingType: text("billing_type", { enum: BILLING_TYPES }).notNull().default("hourly"),
  defaultRateCents: integer("default_rate_cents").notNull().default(0),
  paymentTermsDays: integer("payment_terms_days").notNull().default(30),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`)
    .$onUpdate(() => new Date().toISOString()),
});

export const invoices = sqliteTable("invoices", {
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
  notes: text("notes"),
  googleDocId: text("google_doc_id"),
  localPdfPath: text("local_pdf_path"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`)
    .$onUpdate(() => new Date().toISOString()),
});

export const invoiceLineItems = sqliteTable("invoice_line_items", {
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
});

// --- Drizzle Relations ---

export const clientsRelations = relations(clients, ({ many }) => ({
  invoices: many(invoices),
}));

export const invoicesRelations = relations(invoices, ({ one, many }) => ({
  client: one(clients, {
    fields: [invoices.clientId],
    references: [clients.id],
  }),
  lineItems: many(invoiceLineItems),
}));

export const invoiceLineItemsRelations = relations(invoiceLineItems, ({ one }) => ({
  invoice: one(invoices, {
    fields: [invoiceLineItems.invoiceId],
    references: [invoices.id],
  }),
}));

// --- drizzle-zod Schemas (Zod v4 + OpenAPI) ---

export const selectClientSchema = createSelectSchema(clients);
export const insertClientSchema = createInsertSchema(clients, {
  name: z.string().min(1),
  email: z.email(),
  billingType: z.enum(BILLING_TYPES).optional(),
  defaultRateCents: z.int().nonnegative(),
  paymentTermsDays: z.int().min(0).max(180),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const patchClientSchema = insertClientSchema.partial();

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
})
  .omit({
    id: true,
    subtotalCents: true,
    taxReserveCents: true,
    googleDocId: true,
    localPdfPath: true,
    createdAt: true,
    updatedAt: true,
  })
  .extend({
    lineItems: z.array(insertLineItemSchema).min(1),
  });

export const settings = sqliteTable("settings", {
  id: text("id").primaryKey().default("default"),
  fullName: text("full_name").notNull().default(""),
  company: text("company"),
  email: text("email").notNull().default(""),
  phone: text("phone"),
  taxId: text("tax_id"), // Optional EIN or SSN last-4
  addressLine1: text("address_line_1"),
  city: text("city"),
  state: text("state"),
  postalCode: text("postal_code"),
  defaultTaxRateBps: integer("default_tax_rate_bps").notNull().default(3000), // 3000 bps = 30.00%
  defaultPaymentTermsDays: integer("default_payment_terms_days").notNull().default(30),
  paymentInstructions: text("payment_instructions"),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`)
    .$onUpdate(() => new Date().toISOString()),
});

export type Settings = typeof settings.$inferSelect;

export const selectSettingsSchema = createSelectSchema(settings);

export const updateSettingsSchema = createInsertSchema(settings, {
  fullName: z.string().max(120).optional(),
  company: z.string().max(120).nullable().optional(),
  email: z.union([
    z.email(),
    z.literal(""),
  ]).optional(),
  phone: z.string().max(40).nullable().optional(),
  taxId: z.string().max(40).nullable().optional(),
  addressLine1: z.string().max(160).nullable().optional(),
  city: z.string().max(80).nullable().optional(),
  state: z.string().max(40).nullable().optional(),
  postalCode: z.string().max(20).nullable().optional(),
  defaultTaxRateBps: z.int().min(0).max(10_000).optional(),
  defaultPaymentTermsDays: z.int().min(0).max(180).optional(),
  paymentInstructions: z.string().max(1000).nullable().optional(),
}).omit({
  id: true,
  updatedAt: true,
});

export const expenses = sqliteTable("expenses", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  vendor: text("vendor").notNull(),
  description: text("description").notNull(),
  category: text("category", { enum: EXPENSE_CATEGORIES }).notNull().default("software"),
  expenseDate: text("expense_date").notNull(), // YYYY-MM-DD (cash-basis recognition)
  amountCents: integer("amount_cents").notNull(),
  businessUseBps: integer("business_use_bps").notNull().default(10_000), // 10000 = 100%
  deductibleCents: integer("deductible_cents").notNull(),
  notes: text("notes"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`)
    .$onUpdate(() => new Date().toISOString()),
});

export const selectExpenseSchema = createSelectSchema(expenses);

export const insertExpenseSchema = createInsertSchema(expenses, {
  vendor: z.string().min(1),
  description: z.string().min(1),
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  expenseDate: z.iso.date(),
  amountCents: z.int().positive(),
  businessUseBps: z.int().min(1).max(10_000).optional(),
}).omit({
  id: true,
  deductibleCents: true,
  createdAt: true,
  updatedAt: true,
});

export const patchExpenseSchema = insertExpenseSchema.partial();

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const session = sqliteTable("session", {
  id: text("id").primaryKey(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = sqliteTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp" }),
  refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp" }),
  scope: text("scope"),
  password: text("password"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }),
  updatedAt: integer("updated_at", { mode: "timestamp" }),
});
