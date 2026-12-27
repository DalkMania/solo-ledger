import type { Buffer } from "node:buffer";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import type { PdfStorage } from "./pdf-pipeline.js";

export class LocalPdfStorage implements PdfStorage {
  constructor(private readonly outputDir: string) {}

  async savePdf(filename: string, pdfBuffer: Buffer): Promise<string> {
    const resolvedDir = resolve(this.outputDir);
    await mkdir(resolvedDir, { recursive: true });

    const safeFilename = filename.replace(/[^\w.-]/g, "_");
    const fullPath = join(resolvedDir, safeFilename);
    await writeFile(fullPath, pdfBuffer);

    return fullPath;
  }

  async readPdf(pathOrKey: string): Promise<Buffer | null> {
    try {
      return await readFile(pathOrKey);
    }
    catch {
      return null;
    }
  }
}

export class MemoryPdfStorage implements PdfStorage {
  private readonly store = new Map<string, Buffer>();

  async savePdf(filename: string, pdfBuffer: Buffer): Promise<string> {
    const safeFilename = filename.replace(/[^\w.-]/g, "_");
    const key = `memory://${safeFilename}`;
    this.store.set(key, pdfBuffer);
    return key;
  }

  async readPdf(pathOrKey: string): Promise<Buffer | null> {
    return this.store.get(pathOrKey) ?? null;
  }
}
