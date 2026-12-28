# ADR 006 — Zero-Dependency Resend Email Delivery & Overdue Follow-Up Pipeline

## Status
Accepted (December 2026)

## Context
Generating an invoice PDF is only half of the freelance billing loop—delivering the PDF to clients and following up on overdue invoices previously required downloading the PDF and composing manual emails externally. In a serverless Netlify Functions environment, adding heavy SMTP clients (`nodemailer`) or third-party SDKs increases bundle size and cold-start overhead.

## Decision
1. **Hexagonal `EmailSender` Adapter (`ResendEmailSender` + `MemoryEmailSender`)**:
   - Define a minimal `EmailSender` interface alongside `DocumentGenerator` and `PdfStorage`.
   - Implement `ResendEmailSender` using native `fetch()` against Resend's REST API (`POST https://resend.com`) with base64-encoded PDF attachments, falling back from `EMAIL_FROM` to `OWNER_EMAIL`.
   - Implement `MemoryEmailSender` for zero-config local development and deterministic Vitest integration tests.
2. **On-Demand PDF Attachment & Audit Timestamps**:
   - `POST /api/invoices/{id}/send` automatically generates and stores the PDF if `localPdfPath` does not yet exist, attaches it to the email, transitions `"draft"` invoices to `"sent"`, and records `sentAt`.
   - `POST /api/invoices/{id}/remind` dispatches overdue follow-up nudges for unpaid invoices (`status !== "paid"`) and records `lastReminderSentAt`.

## Consequences
- **Zero Extra Runtime Dependencies**: Keeps the esbuild serverless bundle lean while delivering full PDF-attached email workflows.
- **Complete Audit Visibility**: `sentAt`, `lastReminderSentAt`, and `paidDate` are persisted in SQLite/Turso and surfaced directly in the Invoices table.
