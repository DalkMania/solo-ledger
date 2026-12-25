import { createRoute } from "@hono/zod-openapi";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent, jsonContentRequired } from "stoker/openapi/helpers";
import { createErrorSchema } from "stoker/openapi/schemas";

import { selectSettingsSchema, updateSettingsSchema } from "../../db/schema";

const tags = ["Settings"];

export const get = createRoute({
  path: "/settings",
  method: "get",
  tags,
  responses: {
    [HttpStatusCodes.OK]: jsonContent(
      selectSettingsSchema,
      "Current user and invoicing settings",
    ),
  },
});

export const patch = createRoute({
  path: "/settings",
  method: "patch",
  tags,
  request: {
    body: jsonContentRequired(
      updateSettingsSchema,
      "The settings fields to update",
    ),
  },
  responses: {
    [HttpStatusCodes.OK]: jsonContent(
      selectSettingsSchema,
      "The updated settings",
    ),
    [HttpStatusCodes.UNPROCESSABLE_ENTITY]: jsonContent(
      createErrorSchema(updateSettingsSchema),
      "The validation error(s)",
    ),
  },
});

export type GetRoute = typeof get;
export type PatchRoute = typeof patch;
