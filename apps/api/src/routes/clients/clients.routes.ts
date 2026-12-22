import { createRoute, z } from "@hono/zod-openapi";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent, jsonContentRequired } from "stoker/openapi/helpers";
import { createErrorSchema, IdUUIDParamsSchema } from "stoker/openapi/schemas";

import { insertClientSchema, patchClientSchema, selectClientSchema } from "../../db/schema";

const tags = ["Clients"];

export const list = createRoute({
  path: "/clients",
  method: "get",
  tags,
  responses: {
    [HttpStatusCodes.OK]: jsonContent(z.array(selectClientSchema), "List of all clients"),
  },
});

export const create = createRoute({
  path: "/clients",
  method: "post",
  tags,
  request: {
    body: jsonContentRequired(insertClientSchema, "Client to create"),
  },
  responses: {
    [HttpStatusCodes.CREATED]: jsonContent(selectClientSchema, "The created client"),
    [HttpStatusCodes.UNPROCESSABLE_ENTITY]: jsonContent(createErrorSchema(insertClientSchema), "Validation error(s)"),
  },
});

export const getOne = createRoute({
  path: "/clients/{id}",
  method: "get",
  tags,
  request: {
    params: IdUUIDParamsSchema,
  },
  responses: {
    [HttpStatusCodes.OK]: jsonContent(selectClientSchema, "Requested client"),
    [HttpStatusCodes.NOT_FOUND]: jsonContent(z.object({
      message: z.string(),
    }), "Client not found"),
    [HttpStatusCodes.UNPROCESSABLE_ENTITY]: jsonContent(
      createErrorSchema(IdUUIDParamsSchema),
      "Invalid UUID parameter",
    ),
  },
});

export const patch = createRoute({
  path: "/clients/{id}",
  method: "patch",
  tags,
  request: {
    params: IdUUIDParamsSchema,
    body: jsonContentRequired(patchClientSchema, "Fields to update"),
  },
  responses: {
    [HttpStatusCodes.OK]: jsonContent(selectClientSchema, "Updated client"),
    [HttpStatusCodes.NOT_FOUND]: jsonContent(z.object({
      message: z.string(),
    }), "Client not found"),
    [HttpStatusCodes.UNPROCESSABLE_ENTITY]: jsonContent(
      createErrorSchema(patchClientSchema).or(createErrorSchema(IdUUIDParamsSchema)),
      "Validation error(s)",
    ),
  },
});

export type ListRoute = typeof list;
export type CreateRoute = typeof create;
export type GetOneRoute = typeof getOne;
export type PatchRoute = typeof patch;
