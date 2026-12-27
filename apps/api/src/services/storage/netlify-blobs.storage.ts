import { getStore } from "@netlify/blobs";
import { Buffer } from "node:buffer";

import type { PdfStorage } from "../pdf-pipeline.js";

export class NetlifyBlobsPdfStorage implements PdfStorage {
  private readonly storeName: string;

  constructor(storeName = "sololedger-invoices") {
    this.storeName = storeName;
  }

  async savePdf(filename: string, pdfBuffer: Buffer): Promise<string> {
    const store = getStore(this.storeName);
    const safeFilename = filename.replace(/[^\w.-]/g, "_");
    const arrayBuffer = pdfBuffer.buffer.slice(
      pdfBuffer.byteOffset,
      pdfBuffer.byteOffset + pdfBuffer.byteLength,
    ) as ArrayBuffer;
    await store.set(safeFilename, arrayBuffer);
    return `netlify-blobs://${safeFilename}`;
  }

  async readPdf(location: string): Promise<Buffer | null> {
    const store = getStore(this.storeName);
    const key = location.replace(/^netlify-blobs:\/\//, "");
    const data = await store.get(key, { type: "arrayBuffer" });
    return data
      ? Buffer.from(data)
      : null;
  }
}
