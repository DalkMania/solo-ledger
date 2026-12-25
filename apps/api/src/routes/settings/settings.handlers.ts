import type { RouteHandler } from "@hono/zod-openapi";

import { eq } from "drizzle-orm";
import * as HttpStatusCodes from "stoker/http-status-codes";

import type { AppBindings } from "../../lib/create-app.js";
import type { GetRoute, PatchRoute } from "./settings.routes.js";

import { settings } from "../../db/schema";

const DEFAULT_SETTINGS_ID = "default";

async function getOrCreateSettings(db: AppBindings["Variables"]["db"]) {
  const existing = await db.query.settings.findFirst({
    where: eq(settings.id, DEFAULT_SETTINGS_ID),
  });

  if (existing) {
    return existing;
  }

  const [created] = await db
    .insert(settings)
    .values({ id: DEFAULT_SETTINGS_ID })
    .returning();

  if (!created) {
    throw new Error("Failed to initialize settings");
  }

  return created;
}

export const get: RouteHandler<GetRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const current = await getOrCreateSettings(db);
  return c.json(current, HttpStatusCodes.OK);
};

export const patch: RouteHandler<PatchRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const updates = c.req.valid("json");
  await getOrCreateSettings(db);

  const [updated] = await db
    .update(settings)
    .set(updates)
    .where(eq(settings.id, DEFAULT_SETTINGS_ID))
    .returning();

  if (!updated) {
    throw new Error("Failed to update settings");
  }

  return c.json(updated, HttpStatusCodes.OK);
};
