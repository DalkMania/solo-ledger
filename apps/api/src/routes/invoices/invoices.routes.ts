import { createRoute, z } from "@hono/zod-openapi";
import { INVOICE_STATUSES } from "@solo-ledger/shared";
import * as HttpStatusCodes from "stoker/http-status-codes";
import { jsonContent, jsonContentRequired } from "stoker/openapi/helpers";
import { createErrorSchema, IdUUIDParamsSchema } from "stoker/openapi/schemas";

import { insertInvoiceSchema, selectClientSchema, selectInvoiceSchema, selectLineItemSchema } from "../../db/schema";

const tags = ["Invoices"];

export const invoiceWithRelationsSchema = selectInvoiceSchema.extend({
  client: selectClientSchema,
  lineItems: z.array(selectLineItemSchema),
});

export const updateInvoiceStatusSchema = z.object({
  status: z.enum(INVOICE_STATUSES),
  paidDate: z.iso.date().nullable().optional(),
});

export const list = createRoute({
  path: "/invoices",
  method: "get",
  tags,
  responses: {
    [HttpStatusCodes.OK]: jsonContent(
      z.array(invoiceWithRelationsSchema),
      "List of all invoices with client and line items",
    ),
  },
});

export const create = createRoute({
  path: "/invoices",
  method: "post",
  tags,
  request: {
    body: jsonContentRequired(insertInvoiceSchema, "Invoice to create"),
  },
  responses: {
    [HttpStatusCodes.CREATED]: jsonContent(invoiceWithRelationsSchema, "The created invoice"),
    [HttpStatusCodes.NOT_FOUND]: jsonContent(
      z.object({
        message: z.string(),
      }),
      "Client not found",
    ),
    [HttpStatusCodes.UNPROCESSABLE_ENTITY]: jsonContent(createErrorSchema(insertInvoiceSchema), "Validation error(s)"),
  },
});

export const getOne = createRoute({
  path: "/invoices/{id}",
  method: "get",
  tags,
  request: {
    params: IdUUIDParamsSchema,
  },
  responses: {
    [HttpStatusCodes.OK]: jsonContent(invoiceWithRelationsSchema, "Requested invoice"),
    [HttpStatusCodes.NOT_FOUND]: jsonContent(
      z.object({
        message: z.string(),
      }),
      "Invoice not found",
    ),
    [HttpStatusCodes.UNPROCESSABLE_ENTITY]: jsonContent(
      createErrorSchema(IdUUIDParamsSchema),
      "Invalid UUID parameter",
    ),
  },
});

export const update = createRoute({
  path: "/invoices/{id}",
  method: "patch",
  tags,
  request: {
    params: IdUUIDParamsSchema,
    body: jsonContentRequired(insertInvoiceSchema, "Updated invoice payload"),
  },
  responses: {
    [HttpStatusCodes.OK]: jsonContent(invoiceWithRelationsSchema, "Updated invoice"),
    [HttpStatusCodes.BAD_REQUEST]: jsonContent(
      z.object({
        message: z.string(),
      }),
      "Paid invoices cannot be edited",
    ),
    [HttpStatusCodes.NOT_FOUND]: jsonContent(
      z.object({
        message: z.string(),
      }),
      "Invoice or client not found",
    ),
    [HttpStatusCodes.UNPROCESSABLE_ENTITY]: jsonContent(
      createErrorSchema(insertInvoiceSchema).or(createErrorSchema(IdUUIDParamsSchema)),
      "Validation error(s)",
    ),
  },
});

export const updateStatus = createRoute({
  path: "/invoices/{id}/status",
  method: "patch",
  tags,
  request: {
    params: IdUUIDParamsSchema,
    body: jsonContentRequired(updateInvoiceStatusSchema, "Status update payload"),
  },
  responses: {
    [HttpStatusCodes.OK]: jsonContent(invoiceWithRelationsSchema, "Updated invoice"),
    [HttpStatusCodes.NOT_FOUND]: jsonContent(
      z.object({
        message: z.string(),
      }),
      "Invoice not found",
    ),
    [HttpStatusCodes.UNPROCESSABLE_ENTITY]: jsonContent(
      createErrorSchema(updateInvoiceStatusSchema).or(createErrorSchema(IdUUIDParamsSchema)),
      "Validation error(s)",
    ),
  },
});

export const generatePdf = createRoute({
  path: "/invoices/{id}/generate-pdf",
  method: "post",
  tags,
  request: {
    params: IdUUIDParamsSchema,
  },
  responses: {
    [HttpStatusCodes.OK]: jsonContent(
      invoiceWithRelationsSchema,
      "Invoice with generated Google Doc ID and local PDF path",
    ),
    [HttpStatusCodes.NOT_FOUND]: jsonContent(
      z.object({
        message: z.string(),
      }),
      "Invoice not found",
    ),
  },
});

export const sendInvoiceEmailSchema = z.object({
  to: z.email().optional(),
  subject: z.string().min(1).max(300).optional(),
  message: z.string().min(1).max(5000).optional(),
});

export const send = createRoute({
  path: "/invoices/{id}/send",
  method: "post",
  tags,
  request: {
    params: IdUUIDParamsSchema,
    body: jsonContent(sendInvoiceEmailSchema, "Optional custom recipient, subject, and message"),
  },
  responses: {
    [HttpStatusCodes.OK]: jsonContent(invoiceWithRelationsSchema, "Sent invoice with updated sentAt timestamp"),
    [HttpStatusCodes.BAD_REQUEST]: jsonContent(z.object({
      message: z.string(),
    }), "Email sender not configured"),
    [HttpStatusCodes.NOT_FOUND]: jsonContent(z.object({
      message: z.string(),
    }), "Invoice not found"),
  },
});

export const remind = createRoute({
  path: "/invoices/{id}/remind",
  method: "post",
  tags,
  request: {
    params: IdUUIDParamsSchema,
    body: jsonContent(sendInvoiceEmailSchema, "Optional custom recipient, subject, and message"),
  },
  responses: {
    [HttpStatusCodes.OK]: jsonContent(invoiceWithRelationsSchema, "Invoice with updated lastReminderSentAt timestamp"),
    [HttpStatusCodes.BAD_REQUEST]: jsonContent(z.object({
      message: z.string(),
    }), "Cannot remind on a paid invoice"),
    [HttpStatusCodes.NOT_FOUND]: jsonContent(z.object({
      message: z.string(),
    }), "Invoice not found"),
  },
});

export type ListInvoicesRoute = typeof list;
export type CreateInvoiceRoute = typeof create;
export type GetOneInvoiceRoute = typeof getOne;
export type UpdateInvoiceStatusRoute = typeof updateStatus;
export type GeneratePdfRoute = typeof generatePdf;
export type UpdateInvoiceRoute = typeof update;
export type SendInvoiceRoute = typeof send;
export type RemindInvoiceRoute = typeof remind;
