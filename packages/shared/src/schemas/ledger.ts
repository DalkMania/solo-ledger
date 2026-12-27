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
  paymentInstructions: z.string().max(2000).optional(),
  paymentTerms: z.string().max(2000).optional(),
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
  paymentInstructions: z.string().max(2000).optional(),
  paymentTerms: z.string().max(2000).optional(),
});

export type InvoiceFormValues = z.infer<typeof invoiceFormSchema>;

export function isInvoiceOverdue(
  invoice: { status: InvoiceStatus; dueDate: string },
  todayIso: string = new Date().toISOString().slice(0, 10),
): boolean {
  return (invoice.status === "sent" || invoice.status === "overdue") && invoice.dueDate < todayIso;
}

export function getEffectiveInvoiceStatus(
  invoice: { status: InvoiceStatus; dueDate: string },
  todayIso: string = new Date().toISOString().slice(0, 10),
): { status: InvoiceStatus; daysOverdue: number } {
  if (isInvoiceOverdue(invoice, todayIso)) {
    const dueMs = Date.parse(`${invoice.dueDate}T00:00:00Z`);
    const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
    const daysOverdue = Math.max(1, Math.round((todayMs - dueMs) / 86_400_000));
    return { status: "overdue", daysOverdue };
  }

  return {
    status: invoice.status,
    daysOverdue: 0,
  };
}

export const EXPENSE_CATEGORIES = [
  "software",
  "hosting_cloud",
  "equipment",
  "home_office",
  "education",
  "professional_services",
  "travel_meals",
  "other",
] as const;

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  software: "Software & SaaS",
  hosting_cloud: "Hosting & Cloud",
  equipment: "Hardware & Equipment",
  home_office: "Home Office",
  education: "Books & Education",
  professional_services: "Legal & Accounting",
  travel_meals: "Travel & Meals",
  other: "Other Business",
};

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export function calculateDeductibleCents(amountCents: number, businessUseBps: number): number {
  return Math.round((amountCents * businessUseBps) / 10_000);
}

export const expenseFormSchema = z.object({
  vendor: z.string().min(1, "Vendor or merchant is required"),
  description: z.string().min(1, "Description is required"),
  category: z.enum(EXPENSE_CATEGORIES),
  expenseDate: z.string().min(1, "Expense date is required"),
  amountDollars: z.number().positive("Amount must be greater than 0"),
  businessUsePercent: z.number().min(1).max(100),
  notes: z.string().optional(),
});

export type ExpenseFormValues = z.infer<typeof expenseFormSchema>;

export const COMMON_PAYMENT_TERMS_DAYS = [0, 10, 15, 30, 45, 60] as const;

export const textPresetSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(80),
  content: z.string().min(1).max(2000),
  isDefault: z.boolean().optional(),
});

export type TextPreset = z.infer<typeof textPresetSchema>;

export function calculateDaysBetweenIsoDates(issueDate: string, dueDate: string): number {
  const startMs = Date.parse(`${issueDate}T00:00:00Z`);
  const endMs = Date.parse(`${dueDate}T00:00:00Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return 0;
  }
  return Math.max(0, Math.round((endMs - startMs) / 86_400_000));
}

export function resolveInvoiceTemplateText(
  template: string | null | undefined,
  context: {
    issueDate: string;
    dueDate: string;
    invoiceNumber?: string;
  },
): string {
  if (!template) {
    return "";
  }

  const days = calculateDaysBetweenIsoDates(context.issueDate, context.dueDate);

  return template
    .replaceAll("{{DAYS}}", String(days))
    .replaceAll("{{DUE_DATE}}", context.dueDate)
    .replaceAll("{{INVOICE_NUMBER}}", context.invoiceNumber ?? "");
}
