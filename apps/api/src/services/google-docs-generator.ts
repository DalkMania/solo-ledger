import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { google } from "googleapis";
import type { DocumentGenerator, GeneratedDocumentResult, InvoiceDocumentPayload } from "./pdf-pipeline.js";

export interface GoogleDocsConfig {
  templateDocId: string;
  serviceAccountKeyPath: string;
}

interface ServiceAccountKeyFile {
  type: string;
  client_email: string;
  private_key: string;
}

export class GoogleDocsGenerator implements DocumentGenerator {
  private readonly auth;
  private readonly drive;
  private readonly docs;

  constructor(private readonly config: GoogleDocsConfig) {
    const keyPath = resolve(config.serviceAccountKeyPath);
    const rawKey = JSON.parse(readFileSync(keyPath, "utf8")) as ServiceAccountKeyFile;

    if (rawKey.type !== "service_account" || !rawKey.client_email || !rawKey.private_key) {
      throw new Error(`Invalid Google service account key file at ${keyPath}`);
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
    const MAX_TEMPLATE_ROWS = 5;

    // Use a single space for empty optional fields so inverse replacement remains unique
    const itemReplacements: Record<string, string> = {};
    for (let i = 0; i < MAX_TEMPLATE_ROWS; i++) {
      const rowNum = i + 1;
      const item = payload.lineItems[i];
      itemReplacements[`{{ITEM_${rowNum}_TITLE}}`] = item?.title || " ";
      itemReplacements[`{{ITEM_${rowNum}_QTY}}`] = item?.quantity || " ";
      itemReplacements[`{{ITEM_${rowNum}_PRICE}}`] = item?.unitPriceFormatted || " ";
      itemReplacements[`{{ITEM_${rowNum}_AMOUNT}}`] = item?.amountFormatted || " ";
    }

    const replacements: Record<string, string> = {
      "{{INVOICE_NUMBER}}": payload.invoiceNumber,
      "{{ISSUE_DATE}}": payload.issueDate,
      "{{DUE_DATE}}": payload.dueDate,
      "{{CLIENT_NAME}}": payload.clientName,
      "{{CLIENT_COMPANY}}": payload.clientCompany || " ",
      "{{CLIENT_EMAIL}}": payload.clientEmail,
      "{{CLIENT_ADDRESS}}": payload.clientAddressLine1 || " ",
      "{{CLIENT_CITY}}": payload.clientCity || " ",
      "{{CLIENT_STATE}}": payload.clientState || " ",
      "{{CLIENT_ZIP}}": payload.clientZip || " ",
      "{{SUBTOTAL}}": payload.subtotalFormatted,
      "{{TOTAL}}": payload.totalFormatted,
      ...itemReplacements,
    };

    const entries = Object.entries(replacements);

    // 1. Populate the Google Doc in place
    await this.docs.documents.batchUpdate({
      documentId: docId,
      requestBody: {
        requests: entries.map(([placeholder, value]) => ({
          replaceAllText: {
            containsText: { text: placeholder, matchCase: true },
            replaceText: value,
          },
        })),
      },
    });

    try {
      // 2. Export the populated Google Doc as a PDF buffer
      const exportRes = await this.drive.files.export(
        { fileId: docId, mimeType: "application/pdf" },
        { responseType: "arraybuffer" },
      );

      const pdfBuffer = Buffer.from(exportRes.data as ArrayBuffer);
      return { googleDocId: docId, pdfBuffer };
    } finally {
      // 3. Always restore the {{PLACEHOLDERS}} back into the template Doc
      await this.docs.documents.batchUpdate({
        documentId: docId,
        requestBody: {
          requests: entries.map(([placeholder, value]) => ({
            replaceAllText: {
              containsText: { text: value, matchCase: true },
              replaceText: placeholder,
            },
          })),
        },
      });
    }
  }
}
