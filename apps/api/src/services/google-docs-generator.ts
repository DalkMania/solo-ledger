import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { google, type docs_v1 } from "googleapis";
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

interface ParagraphSnapshot {
  tableIndex: number | null;
  rowIndex: number | null;
  cellIndex: number | null;
  paragraphIndex: number;
  originalText: string;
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

    // 1. Snapshot every paragraph containing {{...}} before making edits
    const initialDoc = await this.docs.documents.get({ documentId: docId });
    const snapshots = this.capturePlaceholderSnapshots(initialDoc.data);

    // 2. Build placeholder replacement map
    const itemReplacements: Record<string, string> = {};
    for (let i = 0; i < MAX_TEMPLATE_ROWS; i++) {
      const rowNum = i + 1;
      const item = payload.lineItems[i];
      itemReplacements[`{{ITEM_${rowNum}_TITLE}}`] = item?.title ?? "";
      itemReplacements[`{{ITEM_${rowNum}_QTY}}`] = item?.quantity ?? "";
      itemReplacements[`{{ITEM_${rowNum}_PRICE}}`] = item?.unitPriceFormatted ?? "";
      itemReplacements[`{{ITEM_${rowNum}_AMOUNT}}`] = item?.amountFormatted ?? "";
    }

    const replacements: Record<string, string> = {
      "{{INVOICE_NUMBER}}": payload.invoiceNumber,
      "{{ISSUE_DATE}}": payload.issueDate,
      "{{DUE_DATE}}": payload.dueDate,
      "{{CLIENT_NAME}}": payload.clientName,
      "{{CLIENT_COMPANY}}": payload.clientCompany ?? "",
      "{{CLIENT_EMAIL}}": payload.clientEmail,
      "{{CLIENT_ADDRESS}}": payload.clientAddressLine1 ?? "",
      "{{CLIENT_CITY}}": payload.clientCity ?? "",
      "{{CLIENT_STATE}}": payload.clientState ?? "",
      "{{CLIENT_ZIP}}": payload.clientZip ?? "",
      "{{SUBTOTAL}}": payload.subtotalFormatted,
      "{{TOTAL}}": payload.totalFormatted,
      ...itemReplacements,
    };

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
    } finally {
      // 5. Restore exact original paragraphs by structural coordinates (collision-free)
      await this.restorePlaceholderSnapshots(docId, snapshots);
    }
  }

  private capturePlaceholderSnapshots(doc: docs_v1.Schema$Document): ParagraphSnapshot[] {
    const snapshots: ParagraphSnapshot[] = [];
    const bodyContent = doc.body?.content ?? [];

    bodyContent.forEach((el, topIdx) => {
      if (el.paragraph) {
        const text = (el.paragraph.elements ?? []).map((e) => e.textRun?.content ?? "").join("");
        if (text.includes("{{")) {
          snapshots.push({
            tableIndex: null,
            rowIndex: null,
            cellIndex: null,
            paragraphIndex: topIdx,
            originalText: text.replace(/\n$/, ""),
          });
        }
      } else if (el.table) {
        el.table.tableRows?.forEach((row, rIdx) => {
          row.tableCells?.forEach((cell, cIdx) => {
            cell.content?.forEach((cellEl, pIdx) => {
              if (cellEl.paragraph) {
                const text = (cellEl.paragraph.elements ?? []).map((e) => e.textRun?.content ?? "").join("");
                if (text.includes("{{")) {
                  snapshots.push({
                    tableIndex: topIdx,
                    rowIndex: rIdx,
                    cellIndex: cIdx,
                    paragraphIndex: pIdx,
                    originalText: text.replace(/\n$/, ""),
                  });
                }
              }
            });
          });
        });
      }
    });

    return snapshots;
  }

  private async restorePlaceholderSnapshots(docId: string, snapshots: ParagraphSnapshot[]): Promise<void> {
    if (snapshots.length === 0) return;

    const currentDoc = await this.docs.documents.get({ documentId: docId });
    const currentBody = currentDoc.data.body?.content ?? [];
    const restoreRequests: docs_v1.Schema$Request[] = [];

    for (const snap of snapshots) {
      const para =
        snap.tableIndex === null
          ? currentBody[snap.paragraphIndex]?.paragraph
          : currentBody[snap.tableIndex]?.table?.tableRows?.[snap.rowIndex!]?.tableCells?.[snap.cellIndex!]?.content?.[
              snap.paragraphIndex
            ]?.paragraph;

      const elements = para?.elements ?? [];
      const startIndex = elements[0]?.startIndex;
      const endIndex = elements[elements.length - 1]?.endIndex;

      if (startIndex !== undefined && startIndex !== null && endIndex !== undefined && endIndex !== null) {
        // Delete current text while preserving the paragraph's trailing newline (endIndex - 1)
        if (endIndex - 1 > startIndex) {
          restoreRequests.push({
            deleteContentRange: {
              range: { startIndex, endIndex: endIndex - 1 },
            },
          });
        }

        // Re-insert the original {{PLACEHOLDER}} string
        if (snap.originalText.length > 0) {
          restoreRequests.push({
            insertText: {
              location: { index: startIndex },
              text: snap.originalText,
            },
          });
        }
      }
    }

    // Sort descending by index so earlier edits do not shift later character indices
    restoreRequests.sort((a, b) => {
      const idxA = a.deleteContentRange?.range?.startIndex ?? a.insertText?.location?.index ?? 0;
      const idxB = b.deleteContentRange?.range?.startIndex ?? b.insertText?.location?.index ?? 0;
      return idxB - idxA;
    });

    if (restoreRequests.length > 0) {
      await this.docs.documents.batchUpdate({
        documentId: docId,
        requestBody: { requests: restoreRequests },
      });
    }
  }
}
