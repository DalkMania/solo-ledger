import type { docs_v1 } from "googleapis";

import { google } from "googleapis";
import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import type { DocumentGenerator, GeneratedDocumentResult, InvoiceDocumentPayload } from "./pdf-pipeline.js";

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

// Path of table coordinates leading to a paragraph: e.g. [{ tableIndex: 2, rowIndex: 0, cellIndex: 1 }]
type TableCellHop = {
  tableIndex: number;
  rowIndex: number;
  cellIndex: number;
};

type ParagraphSnapshot = {
  segmentId: string | null;
  tablePath: TableCellHop[];
  paragraphIndex: number;
  originalText: string;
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
    const MAX_TEMPLATE_ROWS = 5;

    // 1. Take a full structural snapshot of every paragraph containing {{...}} before editing
    const initialDoc = await this.docs.documents.get({ documentId: docId });
    const snapshots = this.captureDocSnapshot(initialDoc.data);

    // 2. Build placeholder replacements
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
      "{{SENDER_NAME}}": payload.senderName,
      "{{SENDER_COMPANY}}": payload.senderCompany ?? "",
      "{{SENDER_EMAIL}}": payload.senderEmail,
      "{{SENDER_PHONE}}": payload.senderPhone ?? "",
      "{{SENDER_TAX_ID}}": payload.senderTaxId ?? "",
      "{{SENDER_ADDRESS}}": payload.senderAddressLine1 ?? "",
      "{{SENDER_CITY}}": payload.senderCity ?? "",
      "{{SENDER_STATE}}": payload.senderState ?? "",
      "{{SENDER_ZIP}}": payload.senderZip ?? "",
      "{{PAYMENT_INSTRUCTIONS}}": (payload.paymentInstructions ?? "")
        .replace(/\r\n/g, "\n")
        .replace(/\n/g, "\v"),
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
    }
    finally {
      // 5. Restore the exact pre-edit snapshot across body, headers, footers, & nested tables
      await this.restoreDocSnapshot(docId, snapshots);
    }
  }

  private captureDocSnapshot(doc: docs_v1.Schema$Document): ParagraphSnapshot[] {
    const snapshots: ParagraphSnapshot[] = [];

    this.scanElements(doc.body?.content ?? [], null, [], snapshots);

    for (const [headerId, header] of Object.entries(doc.headers ?? {})) {
      this.scanElements(header.content ?? [], headerId, [], snapshots);
    }

    for (const [footerId, footer] of Object.entries(doc.footers ?? {})) {
      this.scanElements(footer.content ?? [], footerId, [], snapshots);
    }

    return snapshots;
  }

  private scanElements(
    elements: docs_v1.Schema$StructuralElement[],
    segmentId: string | null,
    tablePath: TableCellHop[],
    snapshots: ParagraphSnapshot[],
  ): void {
    elements.forEach((el, idx) => {
      if (el.paragraph) {
        const text = (el.paragraph.elements ?? []).map(e => e.textRun?.content ?? "").join("");

        if (text.includes("{{")) {
          snapshots.push({
            segmentId,
            tablePath,
            paragraphIndex: idx,
            originalText: text.replace(/\n$/, ""),
          });
        }
      }
      else if (el.table) {
        el.table.tableRows?.forEach((row, rowIndex) => {
          row.tableCells?.forEach((cell, cellIndex) => {
            this.scanElements(
              cell.content ?? [],
              segmentId,
              [
                ...tablePath,
                { tableIndex: idx, rowIndex, cellIndex },
              ],
              snapshots,
            );
          });
        });
      }
    });
  }

  private resolveParagraph(
    doc: docs_v1.Schema$Document,
    snap: ParagraphSnapshot,
  ): docs_v1.Schema$Paragraph | undefined {
    let currentElements
      = snap.segmentId === null
        ? (doc.body?.content ?? [])
        : (doc.headers?.[snap.segmentId]?.content ?? doc.footers?.[snap.segmentId]?.content ?? []);

    for (const hop of snap.tablePath) {
      const cellContent
        = currentElements[hop.tableIndex]?.table?.tableRows?.[hop.rowIndex]?.tableCells?.[hop.cellIndex]?.content;
      if (!cellContent)
        return undefined;
      currentElements = cellContent;
    }

    return currentElements[snap.paragraphIndex]?.paragraph;
  }

  private async restoreDocSnapshot(docId: string, snapshots: ParagraphSnapshot[]): Promise<void> {
    if (snapshots.length === 0)
      return;

    const currentDoc = await this.docs.documents.get({ documentId: docId });

    // Group snapshots per segment (body vs headerId vs footerId) so index sorting stays isolated
    const bySegment = new Map<string, ParagraphSnapshot[]>();
    for (const snap of snapshots) {
      const key = snap.segmentId ?? "__BODY__";
      const group = bySegment.get(key) ?? [];
      group.push(snap);
      bySegment.set(key, group);
    }

    const allRequests: docs_v1.Schema$Request[] = [];

    for (const [, segmentSnapshots] of bySegment) {
      const segmentRequests: Array<{ index: number; req: docs_v1.Schema$Request }> = [];

      for (const snap of segmentSnapshots) {
        const para = this.resolveParagraph(currentDoc.data, snap);
        const elements = para?.elements ?? [];
        const startIndex = elements[0]?.startIndex;
        const endIndex = elements[elements.length - 1]?.endIndex;

        if (startIndex !== undefined && startIndex !== null && endIndex !== undefined && endIndex !== null) {
          const segmentProp = snap.segmentId
            ? { segmentId: snap.segmentId }
            : {};

          // Insert original placeholder at startIndex first to preserve cell styling
          if (snap.originalText.length > 0) {
            segmentRequests.push({
              index: startIndex,
              req: {
                insertText: {
                  location: { index: startIndex, ...segmentProp },
                  text: snap.originalText,
                },
              },
            });
          }

          // Delete populated value right after the restored placeholder
          if (endIndex - 1 > startIndex) {
            segmentRequests.push({
              index: startIndex,
              req: {
                deleteContentRange: {
                  range: {
                    startIndex: startIndex + snap.originalText.length,
                    endIndex: endIndex - 1 + snap.originalText.length,
                    ...segmentProp,
                  },
                },
              },
            });
          }
        }
      }

      // Sort strictly descending within each segment so indices never shift
      segmentRequests.sort((a, b) => b.index - a.index);
      allRequests.push(...segmentRequests.map(item => item.req));
    }

    if (allRequests.length > 0) {
      await this.docs.documents.batchUpdate({
        documentId: docId,
        requestBody: { requests: allRequests },
      });
    }
  }
}
