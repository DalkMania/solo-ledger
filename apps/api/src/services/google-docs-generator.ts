import { Readable } from "node:stream";
import { google } from "googleapis";
import type { DocumentGenerator, GeneratedDocumentResult, InvoiceDocumentPayload } from "./pdf-pipeline.js";

export interface GoogleDocsConfig {
  templateDocId: string;
  outputDriveFolderId: string;
  serviceAccountKeyPath: string;
  savePdfToDrive?: boolean;
}

export class GoogleDocsGenerator implements DocumentGenerator {
  private readonly auth;
  private readonly drive;
  private readonly docs;

  constructor(private readonly config: GoogleDocsConfig) {
    this.auth = new google.auth.GoogleAuth({
      keyFile: config.serviceAccountKeyPath,
      scopes: ["https://googleapis.com", "https://googleapis.com"],
    });

    this.drive = google.drive({ version: "v3", auth: this.auth });
    this.docs = google.docs({ version: "v1", auth: this.auth });
  }

  async generateInvoicePdf(payload: InvoiceDocumentPayload): Promise<GeneratedDocumentResult> {
    // 1. Clone the Google Docs template into the target Drive folder
    const copyRes = await this.drive.files.copy({
      fileId: this.config.templateDocId,
      requestBody: {
        name: `${payload.invoiceNumber} - ${payload.clientName}`,
        parents: [this.config.outputDriveFolderId],
      },
    });

    const googleDocId = copyRes.data.id;
    if (!googleDocId) {
      throw new Error("Google Drive failed to return a file ID for copied template");
    }

    // 2. Replace template placeholders
    const replacements: Record<string, string> = {
      "{{INVOICE_NUMBER}}": payload.invoiceNumber,
      "{{ISSUE_DATE}}": payload.issueDate,
      "{{DUE_DATE}}": payload.dueDate,
      "{{CLIENT_NAME}}": payload.clientName,
      "{{CLIENT_COMPANY}}": payload.clientCompany ?? "",
      "{{CLIENT_EMAIL}}": payload.clientEmail,
      "{{LINE_ITEMS}}": payload.lineItemsFormatted,
      "{{SUBTOTAL}}": payload.subtotalFormatted,
      "{{NOTES}}": payload.notes,
    };

    await this.docs.documents.batchUpdate({
      documentId: googleDocId,
      requestBody: {
        requests: Object.entries(replacements).map(([placeholder, value]) => ({
          replaceAllText: {
            containsText: { text: placeholder, matchCase: true },
            replaceText: value,
          },
        })),
      },
    });

    // 3. Export populated Google Doc as PDF
    const exportRes = await this.drive.files.export(
      { fileId: googleDocId, mimeType: "application/pdf" },
      { responseType: "arraybuffer" },
    );

    const pdfBuffer = Buffer.from(exportRes.data as ArrayBuffer);

    // 4. Optional: Also store the exported PDF inside your Google Drive folder
    if (this.config.savePdfToDrive ?? true) {
      await this.drive.files.create({
        requestBody: {
          name: `${payload.invoiceNumber}.pdf`,
          parents: [this.config.outputDriveFolderId],
          mimeType: "application/pdf",
        },
        media: {
          mimeType: "application/pdf",
          body: Readable.from(pdfBuffer),
        },
      });
    }

    return { googleDocId, pdfBuffer };
  }
}
