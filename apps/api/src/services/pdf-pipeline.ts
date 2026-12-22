export interface InvoiceLineItemDocumentPayload {
  title: string;
  quantity: string;
  unitPriceFormatted: string;
  amountFormatted: string;
}

export interface InvoiceDocumentPayload {
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  clientName: string;
  clientCompany: string | null;
  clientEmail: string;
  clientAddressLine1: string | null;
  clientCity: string | null;
  clientState: string | null;
  clientZip: string | null;
  lineItems: InvoiceLineItemDocumentPayload[];
  subtotalFormatted: string;
  totalFormatted: string;
}

export interface GeneratedDocumentResult {
  googleDocId: string;
  pdfBuffer: Buffer;
}

export interface DocumentGenerator {
  generateInvoicePdf(payload: InvoiceDocumentPayload): Promise<GeneratedDocumentResult>;
}

export interface PdfStorage {
  savePdf(filename: string, pdfBuffer: Buffer): Promise<string>;
}
