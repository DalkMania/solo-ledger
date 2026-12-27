import type { Buffer } from "node:buffer";

import type { PdfStorage } from "../pdf-pipeline.js";

export class MemoryPdfStorage implements PdfStorage {
  private readonly store = new Map<string, Buffer>();

  async savePdf(filename: string, pdfBuffer: Buffer): Promise<string> {
    const safeFilename = filename.replace(/[^\w.-]/g, "_");
    const key = `memory://${safeFilename}`;
    this.store.set(key, pdfBuffer);
    return key;
  }

  async readPdf(location: string): Promise<Buffer | null> {
    return this.store.get(location) ?? null;
  }
}
