/* eslint-disable no-console */
import { serve } from "@hono/node-server";

import type { DocumentGenerator } from "./services/pdf-pipeline.js";

import { buildApp } from "./app.js";
import { createDb } from "./db/index.js";
import env from "./env";
import { GoogleDocsGenerator } from "./services/google-docs-generator.js";
import { LocalPdfStorage } from "./services/local-pdf-storage.js";

const port = Number(env.PORT ?? 8787);
const db = createDb(env.DATABASE_URL ?? "file:local.db", env.DATABASE_AUTH_TOKEN);

const pdfStorage = new LocalPdfStorage(env.INVOICES_OUTPUT_DIR ?? "./generated-invoices");

const documentGenerator: DocumentGenerator
  = env.GOOGLE_TEMPLATE_DOC_ID && env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH
    ? new GoogleDocsGenerator({
        templateDocId: env.GOOGLE_TEMPLATE_DOC_ID,
        serviceAccountKeyPath: env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH,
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
