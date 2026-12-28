import { env } from "@solo-ledger/env/api";

import type { DocumentGenerator } from "./services/pdf-pipeline.js";

import { buildApp } from "./app.js";
import { createDb } from "./db/index.js";
import { createEmailSender } from "./services/email/index.js";
import { GoogleDocsGenerator } from "./services/google-docs-generator.js";
import { createPdfStorage } from "./services/storage/index.js";

export function createRuntimeApp() {
  const db = createDb(env.DATABASE_URL, env.DATABASE_AUTH_TOKEN);

  const pdfStorage
    = env.STORAGE_DRIVER === "netlify-blobs"
      ? createPdfStorage({ driver: "netlify-blobs" })
      : env.STORAGE_DRIVER === "memory"
        ? createPdfStorage({ driver: "memory" })
        : createPdfStorage({ driver: "local", outputDir: env.INVOICES_OUTPUT_DIR });

  const hasGoogleCredentials = Boolean(
    env.GOOGLE_TEMPLATE_DOC_ID
    && (env.GOOGLE_SERVICE_ACCOUNT_JSON || env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH),
  );

  const documentGenerator: DocumentGenerator = hasGoogleCredentials
    ? new GoogleDocsGenerator({
        templateDocId: env.GOOGLE_TEMPLATE_DOC_ID!,
        ...(env.GOOGLE_SERVICE_ACCOUNT_JSON
          ? { serviceAccountJson: env.GOOGLE_SERVICE_ACCOUNT_JSON }
          : {}),
        ...(env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH
          ? { serviceAccountKeyPath: env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH }
          : {}),
      })
    : {
        async generateInvoicePdf() {
          throw new Error("Google Docs credentials are not configured in environment variables");
        },
      };

  const resolvedFromAddress = env.EMAIL_FROM ?? env.OWNER_EMAIL;
  const emailSender
    = env.RESEND_API_KEY && resolvedFromAddress
      ? createEmailSender({
          driver: "resend",
          apiKey: env.RESEND_API_KEY,
          fromAddress: resolvedFromAddress,
        })
      : createEmailSender({ driver: "memory" });

  return buildApp(db, { documentGenerator, pdfStorage, emailSender });
}
