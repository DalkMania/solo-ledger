import type { TextPreset } from "@solo-ledger/shared";

import { z } from "@hono/zod-openapi";
import { textPresetSchema } from "@solo-ledger/shared";
import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";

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
  defaultPaymentTermsDays: integer("default_payment_terms_days").notNull().default(10),
  paymentInstructions: text("payment_instructions"),
  defaultPaymentTerms: text("default_payment_terms"),
  paymentInstructionPresets: text("payment_instruction_presets", { mode: "json" })
    .$type<TextPreset[]>()
    .notNull()
    .default([]),
  paymentTermPresets: text("payment_term_presets", { mode: "json" })
    .$type<TextPreset[]>()
    .notNull()
    .default([]),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`)
    .$onUpdate(() => new Date().toISOString()),
});

export type Settings = typeof settings.$inferSelect;

export const selectSettingsSchema = createSelectSchema(settings, {
  paymentInstructionPresets: z.array(textPresetSchema),
  paymentTermPresets: z.array(textPresetSchema),
});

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
  paymentInstructions: z.string().max(2000).nullable().optional(),
  defaultPaymentTerms: z.string().max(2000).nullable().optional(),
  paymentInstructionPresets: z.array(textPresetSchema).optional(),
  paymentTermPresets: z.array(textPresetSchema).optional(),
}).omit({
  id: true,
  updatedAt: true,
});
