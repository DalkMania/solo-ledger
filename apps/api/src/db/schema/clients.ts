import { z } from "@hono/zod-openapi";
import { BILLING_TYPES } from "@solo-ledger/shared";
import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";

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
  paymentTermsDays: integer("payment_terms_days").notNull().default(10),
  paymentInstructions: text("payment_instructions"),
  paymentTerms: text("payment_terms"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`)
    .$onUpdate(() => new Date().toISOString()),
});

export const selectClientSchema = createSelectSchema(clients);
export const insertClientSchema = createInsertSchema(clients, {
  name: z.string().min(1),
  email: z.email(),
  billingType: z.enum(BILLING_TYPES).optional(),
  defaultRateCents: z.int().nonnegative(),
  paymentTermsDays: z.int().min(0).max(180),
  paymentInstructions: z.string().max(2000).nullable().optional(),
  paymentTerms: z.string().max(2000).nullable().optional(),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const patchClientSchema = insertClientSchema.partial();
