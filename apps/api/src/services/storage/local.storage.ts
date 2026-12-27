import type { Buffer } from "node:buffer";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import type { PdfStorage } from "../pdf-pipeline.js";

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

  async readPdf(location: string): Promise<Buffer | null> {
    try {
      return await readFile(location);
    }
    catch {
      return null;
    }
  }
}
