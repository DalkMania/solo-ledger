import type { PdfStorage } from "../pdf-pipeline.js";

import { LocalPdfStorage } from "./local.storage.js";
import { MemoryPdfStorage } from "./memory.storage.js";
import { NetlifyBlobsPdfStorage } from "./netlify-blobs.storage.js";

export type PdfStorageConfig
  = | { driver: "local"; outputDir: string }
    | { driver: "memory" }
    | { driver: "netlify-blobs"; storeName?: string };

export function createPdfStorage(config: PdfStorageConfig): PdfStorage {
  switch (config.driver) {
    case "local":
      return new LocalPdfStorage(config.outputDir);
    case "memory":
      return new MemoryPdfStorage();
    case "netlify-blobs":
      return new NetlifyBlobsPdfStorage(config.storeName);
  }
}

export { LocalPdfStorage, MemoryPdfStorage, NetlifyBlobsPdfStorage };
