import type { PdfStorage } from "../pdf-pipeline.js";

import { LocalPdfStorage } from "./local.storage.js";
import { MemoryPdfStorage } from "./memory.storage.js";

export type PdfStorageConfig
  = | { driver: "local"; outputDir: string }
    | { driver: "memory" };

export function createPdfStorage(config: PdfStorageConfig): PdfStorage {
  switch (config.driver) {
    case "local":
      return new LocalPdfStorage(config.outputDir);
    case "memory":
      return new MemoryPdfStorage();
  }
}

export { LocalPdfStorage, MemoryPdfStorage };
