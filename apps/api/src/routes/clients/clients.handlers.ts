import type { RouteHandler } from "@hono/zod-openapi";

import { eq } from "drizzle-orm";
import * as HttpStatusCodes from "stoker/http-status-codes";

import type { AppBindings } from "../../lib/create-app.js";
import type { CreateRoute, GetOneRoute, ListRoute, PatchRoute } from "./clients.routes.js";

import { clients } from "../../db/schema";

export const list: RouteHandler<ListRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const allClients = await db.query.clients.findMany({
    orderBy: (fields, { asc }) => [
      asc(fields.name),
    ],
  });
  return c.json(allClients, HttpStatusCodes.OK);
};

export const create: RouteHandler<CreateRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const payload = c.req.valid("json");
  const [inserted] = await db.insert(clients).values(payload).returning();

  if (!inserted) {
    throw new Error("Failed to insert client");
  }

  return c.json(inserted, HttpStatusCodes.CREATED);
};

export const getOne: RouteHandler<GetOneRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const { id } = c.req.valid("param");
  const client = await db.query.clients.findFirst({
    where: eq(clients.id, id),
  });

  if (!client) {
    return c.json({ message: "Client not found" }, HttpStatusCodes.NOT_FOUND);
  }

  return c.json(client, HttpStatusCodes.OK);
};

export const patch: RouteHandler<PatchRoute, AppBindings> = async (c) => {
  const db = c.get("db");
  const { id } = c.req.valid("param");
  const updates = c.req.valid("json");

  const [updated] = await db.update(clients).set(updates).where(eq(clients.id, id)).returning();

  if (!updated) {
    return c.json({ message: "Client not found" }, HttpStatusCodes.NOT_FOUND);
  }

  return c.json(updated, HttpStatusCodes.OK);
};
