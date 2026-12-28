import { Buffer } from "node:buffer";

import type {
  DocumentGenerator,
  GeneratedDocumentResult,
  InvoiceDocumentPayload,
  PdfStorage,
} from "../services/pdf-pipeline.js";

import { MemoryEmailSender } from "../services/email/memory.email-sender.js";

export class FakeDocumentGenerator implements DocumentGenerator {
  public calls: InvoiceDocumentPayload[] = [];

  async generateInvoicePdf(payload: InvoiceDocumentPayload): Promise<GeneratedDocumentResult> {
    this.calls.push(payload);
    return {
      googleDocId: `fake-doc-${payload.invoiceNumber}`,
      pdfBuffer: Buffer.from(`%PDF-1.4 fake pdf for ${payload.invoiceNumber}`),
    };
  }
}

export class FakePdfStorage implements PdfStorage {
  public savedFiles = new Map<string, Buffer>();

  async savePdf(filename: string, pdfBuffer: Buffer): Promise<string> {
    this.savedFiles.set(filename, pdfBuffer);
    return `/fake/invoices/${filename}`;
  }

  async readPdf(location: string): Promise<Buffer | null> {
    const filename = location.replace(/^\/fake\/invoices\//, "");
    return this.savedFiles.get(filename) ?? null;
  }
}

export function createFakeServices() {
  const documentGenerator = new FakeDocumentGenerator();
  const pdfStorage = new FakePdfStorage();
  const emailSender = new MemoryEmailSender();
  return { documentGenerator, pdfStorage, emailSender };
}
