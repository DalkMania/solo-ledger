import type { docs_v1 } from "googleapis";

import { describe, expect, it } from "vitest";

import {
  buildInvoiceReplacements,
  buildRestoreRequests,
  captureDocSnapshot,
  toGoogleDocsText,
} from "./google-docs-snapshot.js";

describe("google-docs-snapshot", () => {
  it("normalizes CRLF and LF newlines into Google Docs vertical tabs (\\v)", () => {
    expect(toGoogleDocsText("Line 1\r\nLine 2\nLine 3")).toBe("Line 1\vLine 2\vLine 3");
    expect(toGoogleDocsText(null)).toBe("");
    expect(toGoogleDocsText(undefined)).toBe("");
  });

  it("builds replacements with multi-line payment instructions, payment terms, and line items", () => {
    const replacements = buildInvoiceReplacements({
      invoiceNumber: "INV-2026-007",
      issueDate: "2026-07-01",
      dueDate: "2026-07-11",
      senderName: "Niklas Dahlqvist",
      senderCompany: "Dahlqvist Labs",
      senderEmail: "niklas@example.test",
      senderPhone: null,
      senderTaxId: null,
      senderAddressLine1: "123 Main St",
      senderCity: "Austin",
      senderState: "TX",
      senderZip: "78701",
      paymentInstructions: "ACH Routing: 111000025\nAccount: 987654321",
      paymentTerms: "Payment is due within 10 days.\nLate fee applies after due date.",
      clientName: "Acme Corp",
      clientCompany: "Acme Inc.",
      clientEmail: "ap@acme.test",
      clientAddressLine1: null,
      clientCity: null,
      clientState: null,
      clientZip: null,
      lineItems: [
        {
          title: "Backend Architecture",
          quantity: "10",
          unitPriceFormatted: "$200.00",
          amountFormatted: "$2,000.00",
        },
      ],
      subtotalFormatted: "$2,000.00",
      totalFormatted: "$2,000.00",
    });

    expect(replacements["{{PAYMENT_INSTRUCTIONS}}"]).toBe("ACH Routing: 111000025\vAccount: 987654321");
    expect(replacements["{{PAYMENT_TERMS}}"]).toBe("Payment is due within 10 days.\vLate fee applies after due date.");
    expect(replacements["{{ITEM_1_TITLE}}"]).toBe("Backend Architecture");
    expect(replacements["{{ITEM_2_TITLE}}"]).toBe("");
  });

  it("captures nested table & footer coordinates and generates descending restore requests", () => {
    const initialDoc: docs_v1.Schema$Document = {
      body: {
        content: [
          {
            paragraph: {
              elements: [
                {
                  startIndex: 1,
                  endIndex: 20,
                  textRun: { content: "{{INVOICE_NUMBER}}\n" },
                },
              ],
            },
          },
          {
            table: {
              tableRows: [
                {
                  tableCells: [
                    {
                      content: [
                        {
                          paragraph: {
                            elements: [
                              {
                                startIndex: 30,
                                endIndex: 55,
                                textRun: { content: "{{PAYMENT_INSTRUCTIONS}}\n" },
                              },
                            ],
                          },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        ],
      },
      footers: {
        "kix.footer1": {
          content: [
            {
              paragraph: {
                elements: [
                  {
                    startIndex: 1,
                    endIndex: 19,
                    textRun: { content: "{{PAYMENT_TERMS}}\n" },
                  },
                ],
              },
            },
          ],
        },
      },
    };

    const snapshots = captureDocSnapshot(initialDoc);
    expect(snapshots).toHaveLength(3);
    expect(snapshots[1]).toEqual({
      segmentId: null,
      tablePath: [
        { tableIndex: 1, rowIndex: 0, cellIndex: 0 },
      ],
      paragraphIndex: 0,
      originalText: "{{PAYMENT_INSTRUCTIONS}}",
    });
    expect(snapshots[2]?.segmentId).toBe("kix.footer1");

    // Simulate post-replacement AST where values replaced placeholders
    const populatedDoc: docs_v1.Schema$Document = {
      body: {
        content: [
          {
            paragraph: {
              elements: [
                {
                  startIndex: 1,
                  endIndex: 14,
                  textRun: { content: "INV-2026-007\n" },
                },
              ],
            },
          },
          {
            table: {
              tableRows: [
                {
                  tableCells: [
                    {
                      content: [
                        {
                          paragraph: {
                            elements: [
                              {
                                startIndex: 30,
                                endIndex: 62,
                                textRun: { content: "ACH: 123\vAcct: 456\n" },
                              },
                            ],
                          },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        ],
      },
      footers: {
        "kix.footer1": {
          content: [
            {
              paragraph: {
                elements: [
                  {
                    startIndex: 1,
                    endIndex: 26,
                    textRun: { content: "Net 10 days from issue.\n" },
                  },
                ],
              },
            },
          ],
        },
      },
    };

    const requests = buildRestoreRequests(populatedDoc, snapshots);
    expect(requests.length).toBe(6);
    // Body requests must be sorted descending (index 30 before index 1)
    expect(requests[0]?.insertText?.location?.index).toBe(30);
    expect(requests[2]?.insertText?.location?.index).toBe(1);
    // Footer request preserves segmentId
    expect(requests[4]?.insertText?.location?.segmentId).toBe("kix.footer1");
  });
});
