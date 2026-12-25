import { createRoute, z } from "@hono/zod-openapi";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent, jsonContentRequired } from "stoker/openapi/helpers";
import { createErrorSchema, IdUUIDParamsSchema } from "stoker/openapi/schemas";

import { insertExpenseSchema, patchExpenseSchema, selectExpenseSchema } from "../../db/schema";

const tags = ["Expenses"];

export const list = createRoute({
  path: "/expenses",
  method: "get",
  tags,
  responses: {
    [HttpStatusCodes.OK]: jsonContent(
      z.array(selectExpenseSchema),
      "List of deductible business expenses",
    ),
  },
});

export const create = createRoute({
  path: "/expenses",
  method: "post",
  tags,
  request: {
    body: jsonContentRequired(insertExpenseSchema, "The expense to record"),
  },
  responses: {
    [HttpStatusCodes.CREATED]: jsonContent(selectExpenseSchema, "The created expense"),
    [HttpStatusCodes.UNPROCESSABLE_ENTITY]: jsonContent(
      createErrorSchema(insertExpenseSchema),
      "The validation error(s)",
    ),
  },
});

export const patch = createRoute({
  path: "/expenses/{id}",
  method: "patch",
  tags,
  request: {
    params: IdUUIDParamsSchema,
    body: jsonContentRequired(patchExpenseSchema, "The expense fields to update"),
  },
  responses: {
    [HttpStatusCodes.OK]: jsonContent(selectExpenseSchema, "The updated expense"),
    [HttpStatusCodes.NOT_FOUND]: jsonContent(
      z.object({
        message: z.string(),
      }),
      "Expense not found",
    ),
    [HttpStatusCodes.UNPROCESSABLE_ENTITY]: jsonContent(
      createErrorSchema(patchExpenseSchema),
      "The validation error(s)",
    ),
  },
});

export const remove = createRoute({
  path: "/expenses/{id}",
  method: "delete",
  tags,
  request: {
    params: IdUUIDParamsSchema,
  },
  responses: {
    [HttpStatusCodes.NO_CONTENT]: {
      description: "Expense deleted",
    },
    [HttpStatusCodes.NOT_FOUND]: jsonContent(
      z.object({
        message: z.string(),
      }),
      "Expense not found",
    ),
  },
});

export type ListExpensesRoute = typeof list;
export type CreateExpenseRoute = typeof create;
export type PatchExpenseRoute = typeof patch;
export type DeleteExpenseRoute = typeof remove;
