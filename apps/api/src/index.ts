import { serve } from "@hono/node-server";
import { buildApp } from "./app.js";
import { createDb } from "./db/index.js";
import { GoogleDocsGenerator } from "./services/google-docs-generator.js";
import { LocalPdfStorage } from "./services/local-pdf-storage.js";
import type { DocumentGenerator } from "./services/pdf-pipeline.js";

const port = Number(process.env.PORT ?? 8787);
const db = createDb(process.env.DATABASE_URL ?? "file:local.db", process.env.DATABASE_AUTH_TOKEN);

const pdfStorage = new LocalPdfStorage(process.env.INVOICES_OUTPUT_DIR ?? "./generated-invoices");

const documentGenerator: DocumentGenerator =
  process.env.GOOGLE_TEMPLATE_DOC_ID &&
  process.env.GOOGLE_DRIVE_FOLDER_ID &&
  process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH
    ? new GoogleDocsGenerator({
        templateDocId: process.env.GOOGLE_TEMPLATE_DOC_ID,
        outputDriveFolderId: process.env.GOOGLE_DRIVE_FOLDER_ID,
        serviceAccountKeyPath: process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH,
        savePdfToDrive: false,
      })
    : {
        async generateInvoicePdf() {
          throw new Error("Google Docs credentials are not configured in environment variables");
        },
      };

const app = buildApp(db, { documentGenerator, pdfStorage });

console.log(`SoloLedger API running on http://localhost:${port}`);
console.log(`OpenAPI Scalar docs at http://localhost:${port}/reference`);

serve({
  fetch: app.fetch,
  port,
});
