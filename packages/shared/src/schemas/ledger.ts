import { z } from "zod";

export const BILLING_TYPES = ["hourly", "flat"] as const;
export type BillingType = (typeof BILLING_TYPES)[number];

export const INVOICE_STATUSES = ["draft", "sent", "paid", "overdue"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const clientFormSchema = z.object({
  name: z.string().min(1, "Client name is required"),
  email: z.email("Valid email is required"),
  company: z.string().optional(),
  addressLine1: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  billingType: z.enum(BILLING_TYPES),
  rateDollars: z.number().min(0, "Rate must be 0 or greater"),
  paymentTermsDays: z.number().int().min(0).max(180),
});

export type ClientFormValues = z.infer<typeof clientFormSchema>;

export const lineItemFormSchema = z.object({
  billingType: z.enum(BILLING_TYPES),
  description: z.string().min(1, "Description is required"),
  quantity: z.number().positive("Must be > 0"),
  unitPriceDollars: z.number().min(0, "Must be >= 0"),
});

export const invoiceFormSchema = z.object({
  clientId: z.string().min(1, "Select a client"),
  invoiceNumber: z.string().min(1, "Invoice # is required"),
  issueDate: z.string().min(1, "Issue date is required"),
  dueDate: z.string().min(1, "Due date is required"),
  taxRatePercent: z.number().min(0).max(100),
  lineItems: z.array(lineItemFormSchema).min(1, "At least one line item is required"),
});

export type InvoiceFormValues = z.infer<typeof invoiceFormSchema>;
