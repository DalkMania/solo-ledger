import { z } from "@hono/zod-openapi";
import { EXPENSE_CATEGORIES } from "@solo-ledger/shared";
import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";

export const expenses = sqliteTable(
  "expenses",
  {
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
  },
  table => [
    index("expenses_expense_date_idx").on(table.expenseDate),
  ],
);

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
