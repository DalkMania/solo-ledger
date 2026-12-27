import type { Buffer } from "node:buffer";

export type InvoiceLineItemDocumentPayload = {
  title: string;
  quantity: string;
  unitPriceFormatted: string;
  amountFormatted: string;
};

export type InvoiceDocumentPayload = {
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  // Sender (from Settings)
  senderName: string;
  senderCompany: string | null;
  senderEmail: string;
  senderPhone: string | null;
  senderTaxId: string | null;
  senderAddressLine1: string | null;
  senderCity: string | null;
  senderState: string | null;
  senderZip: string | null;
  paymentInstructions: string | null;
  paymentTerms: string | null;
  // Client
  clientName: string;
  clientCompany: string | null;
  clientEmail: string;
  clientAddressLine1: string | null;
  clientCity: string | null;
  clientState: string | null;
  clientZip: string | null;
  // Line Items & Totals
  lineItems: InvoiceLineItemDocumentPayload[];
  subtotalFormatted: string;
  totalFormatted: string;
};

export type GeneratedDocumentResult = {
  googleDocId: string;
  pdfBuffer: Buffer;
};

export type DocumentGenerator = {
  generateInvoicePdf: (payload: InvoiceDocumentPayload) => Promise<GeneratedDocumentResult>;
};

export type PdfStorage = {
  savePdf: (filename: string, pdfBuffer: Buffer) => Promise<string>;
  readPdf: (location: string) => Promise<Buffer | null>;
};
