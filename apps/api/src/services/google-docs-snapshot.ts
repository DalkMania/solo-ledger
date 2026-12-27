import type { docs_v1 } from "googleapis";

import type { InvoiceDocumentPayload } from "./pdf-pipeline.js";

// Path of table coordinates leading to a paragraph: e.g. [{ tableIndex: 2, rowIndex: 0, cellIndex: 1 }]
export type TableCellHop = {
  tableIndex: number;
  rowIndex: number;
  cellIndex: number;
};

export type ParagraphSnapshot = {
  segmentId: string | null;
  tablePath: TableCellHop[];
  paragraphIndex: number;
  originalText: string;
};

/**
 * Normalizes newlines (\r\n or \n) into Google Docs vertical tabs (\v)
 * so multi-line blocks render inside the same paragraph without shifting paragraphIndex.
 */
export function toGoogleDocsText(value: string | null | undefined): string {
  if (!value) {
    return "";
  }
  return value.replace(/\r\n/g, "\n").replace(/\n/g, "\v");
}

export function buildInvoiceReplacements(payload: InvoiceDocumentPayload): Record<string, string> {
  const MAX_TEMPLATE_ROWS = 5;
  const itemReplacements: Record<string, string> = {};

  for (let i = 0; i < MAX_TEMPLATE_ROWS; i++) {
    const rowNum = i + 1;
    const item = payload.lineItems[i];
    itemReplacements[`{{ITEM_${rowNum}_TITLE}}`] = item?.title ?? "";
    itemReplacements[`{{ITEM_${rowNum}_QTY}}`] = item?.quantity ?? "";
    itemReplacements[`{{ITEM_${rowNum}_PRICE}}`] = item?.unitPriceFormatted ?? "";
    itemReplacements[`{{ITEM_${rowNum}_AMOUNT}}`] = item?.amountFormatted ?? "";
  }

  return {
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
    "{{PAYMENT_INSTRUCTIONS}}": toGoogleDocsText(payload.paymentInstructions),
    "{{PAYMENT_TERMS}}": toGoogleDocsText(payload.paymentTerms),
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
}

function scanElements(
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
          scanElements(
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

export function captureDocSnapshot(doc: docs_v1.Schema$Document): ParagraphSnapshot[] {
  const snapshots: ParagraphSnapshot[] = [];

  scanElements(doc.body?.content ?? [], null, [], snapshots);

  for (const [headerId, header] of Object.entries(doc.headers ?? {})) {
    scanElements(header.content ?? [], headerId, [], snapshots);
  }

  for (const [footerId, footer] of Object.entries(doc.footers ?? {})) {
    scanElements(footer.content ?? [], footerId, [], snapshots);
  }

  return snapshots;
}

function resolveParagraph(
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
    if (!cellContent) {
      return undefined;
    }
    currentElements = cellContent;
  }

  return currentElements[snap.paragraphIndex]?.paragraph;
}

export function buildRestoreRequests(
  currentDoc: docs_v1.Schema$Document,
  snapshots: ParagraphSnapshot[],
): docs_v1.Schema$Request[] {
  if (snapshots.length === 0) {
    return [];
  }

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
      const para = resolveParagraph(currentDoc, snap);
      const elements = para?.elements ?? [];
      const startIndex = elements[0]?.startIndex;
      const endIndex = elements[elements.length - 1]?.endIndex;

      if (startIndex !== undefined && startIndex !== null && endIndex !== undefined && endIndex !== null) {
        const segmentProp = snap.segmentId
          ? { segmentId: snap.segmentId }
          : {};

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

    segmentRequests.sort((a, b) => b.index - a.index);
    allRequests.push(...segmentRequests.map(item => item.req));
  }

  return allRequests;
}
