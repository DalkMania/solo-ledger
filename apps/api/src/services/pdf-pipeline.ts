export interface InvoiceDocumentPayload {
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  clientName: string;
  clientCompany: string | null;
  clientEmail: string;
  lineItemsFormatted: string;
  subtotalFormatted: string;
  notes: string;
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
