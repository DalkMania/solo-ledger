import type { docs_v1 } from "googleapis";

import { google } from "googleapis";
import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import type { DocumentGenerator, GeneratedDocumentResult, InvoiceDocumentPayload } from "./pdf-pipeline.js";

export type GoogleDocsConfig = {
  templateDocId: string;
  serviceAccountKeyPath: string;
};

type ServiceAccountKeyFile = {
  type: string;
  client_email: string;
  private_key: string;
};

type ParagraphSnapshot = {
  segmentId: string | null;
  tableIndex: number | null;
  rowIndex: number | null;
  cellIndex: number | null;
  paragraphIndex: number;
  originalText: string;
};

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
    }
    finally {
      // 1. Restore body/table cells via structural coordinates
      await this.restorePlaceholderSnapshots(docId, snapshots);

      // 2. Restore unique scalar fields (catches nested tables, headers, footers, & duplicate {{TOTAL}})
      const scalarRestoreEntries = Object.entries(replacements).filter(
        ([key, val]) => !key.startsWith("{{ITEM_") && key !== "{{SUBTOTAL}}" && val.trim().length > 0,
      );

      if (scalarRestoreEntries.length > 0) {
        await this.docs.documents.batchUpdate({
          documentId: docId,
          requestBody: {
            requests: scalarRestoreEntries.map(([placeholder, value]) => ({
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

  private capturePlaceholderSnapshots(doc: docs_v1.Schema$Document): ParagraphSnapshot[] {
    const snapshots: ParagraphSnapshot[] = [];

    // 1. Main document body
    this.scanStructuralElements(doc.body?.content ?? [], null, snapshots);

    // 2. Document headers (if present)
    for (const [headerId, header] of Object.entries(doc.headers ?? {})) {
      this.scanStructuralElements(header.content ?? [], headerId, snapshots);
    }

    // 3. Document footers (if present)
    for (const [footerId, footer] of Object.entries(doc.footers ?? {})) {
      this.scanStructuralElements(footer.content ?? [], footerId, snapshots);
    }

    return snapshots;
  }

  private scanStructuralElements(
    content: docs_v1.Schema$StructuralElement[],
    segmentId: string | null,
    snapshots: ParagraphSnapshot[],
  ): void {
    content.forEach((el, topIdx) => {
      if (el.paragraph) {
        const text = (el.paragraph.elements ?? []).map(e => e.textRun?.content ?? "").join("");
        if (text.includes("{{")) {
          snapshots.push({
            segmentId,
            tableIndex: null,
            rowIndex: null,
            cellIndex: null,
            paragraphIndex: topIdx,
            originalText: text.replace(/\n$/, ""),
          });
        }
      }
      else if (el.table) {
        el.table.tableRows?.forEach((row, rIdx) => {
          row.tableCells?.forEach((cell, cIdx) => {
            cell.content?.forEach((cellEl, pIdx) => {
              if (cellEl.paragraph) {
                const text = (cellEl.paragraph.elements ?? []).map(e => e.textRun?.content ?? "").join("");
                if (text.includes("{{")) {
                  snapshots.push({
                    segmentId,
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
  }

  private async restorePlaceholderSnapshots(docId: string, snapshots: ParagraphSnapshot[]): Promise<void> {
    if (snapshots.length === 0)
      return;

    const currentDoc = await this.docs.documents.get({ documentId: docId });

    // Group snapshots by segmentId ('__BODY__' for main body, or headerId/footerId)
    const bySegment = new Map<string, ParagraphSnapshot[]>();
    for (const snap of snapshots) {
      const key = snap.segmentId ?? "__BODY__";
      const list = bySegment.get(key) ?? [];
      list.push(snap);
      bySegment.set(key, list);
    }

    const allRequests: docs_v1.Schema$Request[] = [];

    for (const [, segmentSnapshots] of bySegment) {
      const segmentRequests: Array<{ index: number; req: docs_v1.Schema$Request }> = [];

      for (const snap of segmentSnapshots) {
        const containerContent
          = snap.segmentId === null
            ? (currentDoc.data.body?.content ?? [])
            : (currentDoc.data.headers?.[snap.segmentId]?.content
              ?? currentDoc.data.footers?.[snap.segmentId]?.content
              ?? []);

        const para
          = snap.tableIndex === null
            ? containerContent[snap.paragraphIndex]?.paragraph
            : containerContent[snap.tableIndex]?.table?.tableRows?.[snap.rowIndex!]?.tableCells?.[snap.cellIndex!]
              ?.content?.[snap.paragraphIndex]
              ?.paragraph;

        const elements = para?.elements ?? [];
        const startIndex = elements[0]?.startIndex;
        const endIndex = elements[elements.length - 1]?.endIndex;

        if (startIndex !== undefined && startIndex !== null && endIndex !== undefined && endIndex !== null) {
          const segmentProp = snap.segmentId
            ? { segmentId: snap.segmentId }
            : {};

          // 1. Insert original placeholder at startIndex, then 2. delete old text after it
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

      // Sort strictly descending within this segment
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
