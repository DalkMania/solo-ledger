import { google } from "googleapis";
import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import type { DocumentGenerator, GeneratedDocumentResult, InvoiceDocumentPayload } from "./pdf-pipeline.js";

import {
  buildInvoiceReplacements,
  buildRestoreRequests,
  captureDocSnapshot,
} from "./google-docs-snapshot.js";

export type GoogleDocsConfig = {
  templateDocId: string;
  serviceAccountKeyPath?: string;
  serviceAccountJson?: string;
};

type ServiceAccountKeyFile = {
  type: string;
  client_email: string;
  private_key: string;
};

export class GoogleDocsGenerator implements DocumentGenerator {
  private readonly auth;
  private readonly drive;
  private readonly docs;

  constructor(private readonly config: GoogleDocsConfig) {
    let rawJson: string;
    let sourceLabel: string;

    if (config.serviceAccountJson) {
      rawJson = config.serviceAccountJson;
      sourceLabel = "GOOGLE_SERVICE_ACCOUNT_JSON";
    }
    else if (config.serviceAccountKeyPath) {
      const keyPath = resolve(config.serviceAccountKeyPath);
      rawJson = readFileSync(keyPath, "utf8");
      sourceLabel = keyPath;
    }
    else {
      throw new Error(
        "Missing Google credentials: set either GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_SERVICE_ACCOUNT_KEY_PATH",
      );
    }

    const rawKey = JSON.parse(rawJson) as ServiceAccountKeyFile;

    if (rawKey.type !== "service_account" || !rawKey.client_email || !rawKey.private_key) {
      throw new Error(`Invalid Google service account credentials in ${sourceLabel}`);
    }

    this.auth = new google.auth.JWT({
      email: rawKey.client_email,
      key: rawKey.private_key,
      scopes: ["https://www.googleapis.com/auth/drive", "https://www.googleapis.com/auth/documents"],
    });

    this.drive = google.drive({ version: "v3", auth: this.auth });
    this.docs = google.docs({ version: "v1", auth: this.auth });
  }

  async generateInvoicePdf(payload: InvoiceDocumentPayload): Promise<GeneratedDocumentResult> {
    await this.auth.authorize();

    const docId = this.config.templateDocId;

    // 1. Capture pre-edit AST coordinates of every paragraph containing {{...}}
    const initialDoc = await this.docs.documents.get({ documentId: docId });
    const snapshots = captureDocSnapshot(initialDoc.data);

    // 2. Build placeholder replacements (with {{PAYMENT_TERMS}} & \n -> \v soft breaks)
    const replacements = buildInvoiceReplacements(payload);

    // 3. Populate the Google Doc in place
    await this.docs.documents.batchUpdate({
      documentId: docId,
      requestBody: {
        requests: Object.entries(replacements).map(([placeholder, value]) => ({
          replaceAllText: {
            containsText: { text: placeholder, matchCase: true },
            replaceText: value,
          },
        })),
      },
    });

    try {
      // 4. Export populated Google Doc as PDF
      const exportRes = await this.drive.files.export(
        { fileId: docId, mimeType: "application/pdf" },
        { responseType: "arraybuffer" },
      );

      const pdfBuffer = Buffer.from(exportRes.data as ArrayBuffer);
      return { googleDocId: docId, pdfBuffer };
    }
    finally {
      // 5. Restore the exact pre-edit snapshot across body, headers, footers, & nested tables
      if (snapshots.length > 0) {
        const currentDoc = await this.docs.documents.get({ documentId: docId });
        const requests = buildRestoreRequests(currentDoc.data, snapshots);
        if (requests.length > 0) {
          await this.docs.documents.batchUpdate({
            documentId: docId,
            requestBody: { requests },
          });
        }
      }
    }
  }
}
