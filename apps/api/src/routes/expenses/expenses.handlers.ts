import type { RouteHandler } from "@hono/zod-openapi";

import { calculateDeductibleCents } from "@solo-ledger/shared";
import { eq } from "drizzle-orm";
import * as HttpStatusCodes from "stoker/http-status-codes";

import type { AppBindings } from "../../lib/create-app.js";
import type {
  CreateExpenseRoute,
  DeleteExpenseRoute,
  ListExpensesRoute,
  PatchExpenseRoute,
} from "./expenses.routes.js";

import { expenses } from "../../db/schema";

export const list: RouteHandler<ListExpensesRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const rows = await db.query.expenses.findMany({
    orderBy: (fields, { desc }) => [
      desc(fields.expenseDate),
    ],
  });
  return c.json(rows, HttpStatusCodes.OK);
};

export const create: RouteHandler<CreateExpenseRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const payload = c.req.valid("json");
  const businessUseBps = payload.businessUseBps ?? 10_000;
  const deductibleCents = calculateDeductibleCents(payload.amountCents, businessUseBps);

  const [inserted] = await db
    .insert(expenses)
    .values({
      ...payload,
      businessUseBps,
      deductibleCents,
    })
    .returning();

  if (!inserted) {
    throw new Error("Failed to insert expense");
  }

  return c.json(inserted, HttpStatusCodes.CREATED);
};

export const patch: RouteHandler<PatchExpenseRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const { id } = c.req.valid("param");
  const updates = c.req.valid("json");

  const existing = await db.query.expenses.findFirst({
    where: eq(expenses.id, id),
  });

  if (!existing) {
    return c.json({ message: "Expense not found" }, HttpStatusCodes.NOT_FOUND);
  }

  const nextAmountCents = updates.amountCents ?? existing.amountCents;
  const nextBusinessUseBps = updates.businessUseBps ?? existing.businessUseBps;
  const deductibleCents = calculateDeductibleCents(nextAmountCents, nextBusinessUseBps);

  const [updated] = await db
    .update(expenses)
    .set({
      ...updates,
      deductibleCents,
    })
    .where(eq(expenses.id, id))
    .returning();

  if (!updated) {
    return c.json({ message: "Expense not found" }, HttpStatusCodes.NOT_FOUND);
  }

  return c.json(updated, HttpStatusCodes.OK);
};

export const remove: RouteHandler<DeleteExpenseRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const { id } = c.req.valid("param");

  const [deleted] = await db
    .delete(expenses)
    .where(eq(expenses.id, id))
    .returning();

  if (!deleted) {
    return c.json({ message: "Expense not found" }, HttpStatusCodes.NOT_FOUND);
  }

  return c.body(null, HttpStatusCodes.NO_CONTENT);
};
