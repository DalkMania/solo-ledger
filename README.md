# SoloLedger

**A lightweight, local-first 1099 freelance invoicing and tax-reserve ledger with automated Google Docs PDF generation.**

SoloLedger is built for independent contractors who want instant visibility into **billed vs. collected (cash-basis) 1099 income**, **deductible Schedule C work expenses**, **IRS Form 1040-ES quarterly tax set-asides**, and **one-click invoice PDF generation** using customizable Google Docs templates—without the overhead of bloated SaaS tools or heavy Chromium desktop wrappers.

---

## Key Features

- **1099 Cash-Basis Tax & Income Dashboard:** Tracks total billed, collected gross income (recognized by `paidDate`), deductible Schedule C expenses, net taxable profit, safe-to-spend net earnings, and automated tax reserves (`basis points` precision), visualized with **Recharts** and grouped into **IRS 1040-ES quarterly windows** (`Q1`–`Q4`) with active deadline and overdue invoice alerts.
- **Hourly & Flat-Rate Invoicing with Direct Email Delivery:** Supports hourly and flat-rate billing, full editing for unpaid invoices/clients/expenses, custom cash-basis pay dates, dynamic overdue detection, sequential `INV-YYYY-NNNN` numbering, cascading payment presets (`{{DAYS}}`, `{{DUE_DATE}}`), and one-click **Resend** email delivery with PDF attachments and overdue reminders.
- **Schedule C Expense & Deduction Tracking:** Logs deductible business expenses with integer-cent amounts and `basis points` business-use percentages (`100%` software/hosting, partial-use equipment/meals), automatically lowering net profit and Form 1040-ES quarterly tax reserves.
- **Configurable Sender Profile & Reusable Payment Presets:** Stores your business details, tax reserve rate, payment terms, and named **Payment Instructions** and **Payment Terms** presets (supporting dynamic `{{DAYS}}`, `{{DUE_DATE}}`, and `{{INVOICE_NUMBER}}` tokens) that cascade from Settings -> Client -> Invoice snapshots.
- **Google Docs Template -> Local PDF Pipeline:** Populates a styled Google Docs invoice template via the Google Docs & Drive APIs, exports a single-page PDF to local disk, streams it directly in the browser, and restores template placeholders using recursive structural document coordinates.
- **End-to-End Type Safety without Codegen:** Single-source-of-truth **Drizzle ORM** + **Zod** schemas in `@solo-ledger/shared` power **OpenAPI 3.1** validation, interactive **Scalar** API documentation, `react-hook-form` validation, and a typed **Hono RPC** client (`@solo-ledger/api-client`) prefetched via **TanStack Start** & **TanStack Query** SSR loaders.
- **Single-Owner Authentication:** Better Auth + Drizzle SQLite session cookies + `OWNER_EMAIL` registration lock.
- **Year-End Schedule C CSV Export:** Downloads an accountant-ready CSV (`GET /api/stats/export?year=YYYY`) summarizing collected 1099 income, deductible Schedule C expenses, net profit, and quarterly tax set-asides.
- **Dual-Mode Local or Serverless Hosting:** Runs offline against local SQLite (`file:local.db`) and disk PDFs (`STORAGE_DRIVER=local`), or deploys to **Netlify Functions + Turso (`libsql://`) + Netlify Blobs** (`STORAGE_DRIVER=netlify-blobs`) under a single custom domain.

---

## Architecture Overview

```text
+-----------------------------------------------------------------------+

|                    Frontend: TanStack Start & React                   |
|        SSR Loaders • TanStack Query & Table • shadcn/ui (Base UI)     |
+-----------------------------------+-----------------------------------+
                                    | Typed RPC Client
                                    | Local Proxy or Same-Origin /api/*
                                    v
+-----------------------------------+-----------------------------------+

|                      Backend: OpenAPIHono & Node                      |
|           Zod Validation • Scalar API Reference (/reference)          |
+-----------------------------------+-----------------------------------+

|      Drizzle ORM + libSQL        |           Adapter Interfaces          |
|   SQLite (local.db) / Turso      | DocumentGenerator • PdfStorage • Email|
+----------------------------------+-------------------+-------------------+
                                                       |
                            +--------------------------+--------------------------+
                            v                          v                          v
                  Google Docs & Drive        PdfStorage Adapters         EmailSender Adapters
               (Template -> PDF Export)   (Local / Memory / Blobs)       (Resend API / Memory)


```

### Monorepo Structure

```text
solo-ledger/
├── apps/
│   ├── api/                 # OpenAPIHono server, modular Drizzle SQLite schema, & Google Docs/Storage adapters
│   └── web/                 # TanStack Start SSR + TanStack Query/Table + shadcn/ui + Recharts frontend
├── netlify/
│   └── functions/           # Serverless SSR (TanStack Start) & Hono API entrypoints
├── packages/
│   ├── api-client/          # Typed Hono RPC client wrapper (hc<AppType>)
│   ├── env/                 # Centralized Zod environment validation (@solo-ledger/env/api & /web)
│   ├── eslint-config/       # Shared ESLint flat configuration
│   └── shared/              # Pure domain math (cents/bps, IRS quarters, template tokens) & Zod schemas
├── docs/
│   └── adr/                 # Architecture Decision Records (001–005)
├── netlify.toml             # Netlify build, redirects (/api/* & /*), and esbuild function config
└── .github/workflows/       # Automated CI checks (lint, typecheck, test, build)
```

---

## Architecture Decision Records

Key design trade-offs are documented in [`docs/adr/`](./docs/adr/):

1. **[ADR 001 — Local-First Web Architecture over Electron or Next.js](./docs/adr/001-local-first-web-architecture.md):** Why a decoupled Hono API + TanStack Start web app beats bundling a 150MB Chromium wrapper while remaining cloud-ready.
2. **[ADR 002 — Integer-Cent Currency, Basis-Point Tax Rates, and Cash-Basis 1099 Math](./docs/adr/002-integer-cents-and-cash-basis-1099-math.md):** Why money is stored in integer cents, tax rates in basis points, and 1099 income is recognized strictly by `paidDate` across IRS 1040-ES periods.
3. **[ADR 003 — In-Place Google Docs Template Population with Structural Coordinate Restoration](./docs/adr/003-google-docs-template-snapshot-pipeline.md):** How editing a shared template in place and restoring via recursive structural coordinates avoids Google Service Account `0 GB` storage quota limits and value-collision bugs.
4. **[ADR 004 — Self-Hosted Single-Owner Auth with Better Auth](./docs/adr/004-single-owner-better-auth.md):** Why embedding Better Auth directly into the Hono API with a Drizzle SQLite adapter and an `OWNER_EMAIL` registration hook protects SSR routes and endpoints without external auth fees or third-party SaaS dependencies.
5. **[ADR 005 — Dual-Mode Serverless Deployment on Netlify with Turso and Netlify Blobs](./docs/adr/005-netlify-serverless-deployment.md):** How pre-bundling TanStack Start SSR and Hono API functions with `esbuild` (`@libsql/client/web`) and persisting PDFs in Netlify Blobs delivers zero-cost, same-origin cloud hosting.
6. **[ADR 006 — Zero-Dependency Resend Email Delivery & Overdue Follow-Up Pipeline](./docs/adr/006-resend-invoice-email-delivery.md):** How a `fetch`-based Resend REST adapter and `MemoryEmailSender` deliver PDF-attached invoices and overdue nudges without bloating the serverless bundle.


---

## Local Setup

### Prerequisites

- **Node.js** 22+
- **pnpm** 10+
- A Google Cloud project with the **Google Drive API** and **Google Docs API** enabled, plus a Service Account JSON key.

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Configure Environment Variables

Create a `.env` file in the repository root:

```env
PORT=8787
LOG_LEVEL=info

# Database (Local SQLite by default, or Turso libsql:// URL + auth token)
DATABASE_URL=file:local.db
# DATABASE_AUTH_TOKEN=your-turso-auth-token

# PDF Storage ("local" writes to disk; "memory" streams statelessly for serverless hosts)
STORAGE_DRIVER=local
INVOICES_OUTPUT_DIR=./generated-invoices

# Google Docs & Drive API (use key path locally or inline JSON string in cloud hosting)
GOOGLE_SERVICE_ACCOUNT_KEY_PATH=../../service-account.json
# GOOGLE_SERVICE_ACCOUNT_JSON={"type":"service_account",...}
GOOGLE_TEMPLATE_DOC_ID=your-google-doc-template-id

# Frontend & Better Auth
API_URL=http://localhost:8787
BETTER_AUTH_SECRET=replace-with-a-random-32-plus-character-secret
BETTER_AUTH_URL=http://localhost:8787
WEB_ORIGIN=http://yourdomain.com
OWNER_EMAIL=your@email.com
# Optional: Resend API for direct invoice & reminder emails (EMAIL_FROM falls back to OWNER_EMAIL)
# RESEND_API_KEY=re_...
# EMAIL_FROM=Niklas Dahlqvist <invoices@yourdomain.com>
```

Place your Service Account JSON key at `service-account.json` in the repository root and share your Google Doc invoice template with the Service Account's `client_email` as **Editor**.

#### Supported Google Doc Template Placeholders

- **Header / Metadata:** `{{INVOICE_NUMBER}}`, `{{ISSUE_DATE}}`, `{{DUE_DATE}}`
- **Sender Details (from Settings):** `{{SENDER_NAME}}`, `{{SENDER_COMPANY}}`, `{{SENDER_EMAIL}}`, `{{SENDER_PHONE}}`, `{{SENDER_TAX_ID}}`, `{{SENDER_ADDRESS}}`, `{{SENDER_CITY}}`, `{{SENDER_STATE}}`, `{{SENDER_ZIP}}`, `{{PAYMENT_INSTRUCTIONS}}`, {{PAYMENT_TERMS}}
- **Client Details:** `{{CLIENT_NAME}}`, `{{CLIENT_COMPANY}}`, `{{CLIENT_EMAIL}}`, `{{CLIENT_ADDRESS}}`, `{{CLIENT_CITY}}`, `{{CLIENT_STATE}}`, `{{CLIENT_ZIP}}`
- **Line Items (Rows 1–5):** `{{ITEM_1_TITLE}}`, `{{ITEM_1_QTY}}`, `{{ITEM_1_PRICE}}`, `{{ITEM_1_AMOUNT}}` (through `ITEM_5_*`)
- **Totals:** `{{SUBTOTAL}}`, `{{TOTAL}}`

### 3. Run Database Migrations

```bash
pnpm --filter @solo-ledger/api db:migrate
```

### 4. Start Development Servers

```bash
pnpm dev
```

- **Web Dashboard:** `http://localhost:3000`
- **Interactive OpenAPI Docs (Scalar):** `http://localhost:8787/reference`
- **OpenAPI 3.1 JSON Spec:** `http://localhost:8787/doc`

---

### Deployment Modes (Local vs. Hosted)

- **Local Mode (Default):** Uses `DATABASE_URL=file:local.db`, `STORAGE_DRIVER=local`, and `GOOGLE_SERVICE_ACCOUNT_KEY_PATH=../../service-account.json` to store data and exported PDFs on local disk.
- **Hosted / Serverless Mode (Turso + Cloud):** Set `DATABASE_URL=libsql://...` with `DATABASE_AUTH_TOKEN`, `STORAGE_DRIVER=memory` (to stream PDFs without disk persistence), and `GOOGLE_SERVICE_ACCOUNT_JSON='{"type":"service_account",...}'`, updating `API_URL`, `BETTER_AUTH_URL`, and `WEB_ORIGIN` to your production domain.

## Scripts

| Command          | Description                                                                                         |
| :--------------- | :-------------------------------------------------------------------------------------------------- |
| `pnpm dev`       | Starts the Hono API (`:8787`) and TanStack Start frontend (`:3000`) in parallel                     |
| `pnpm test`      | Runs unit tests (`@solo-ledger/shared`) and in-memory SQLite integration tests (`@solo-ledger/api`) |
| `pnpm typecheck` | Runs strict TypeScript checks across all apps and packages                                          |
| `pnpm lint`      | Lints the entire monorepo using the shared ESLint flat config                                       |
| `pnpm build`     | Compiles the API and builds the production TanStack Start bundle                                    |

---

## Roadmap

- [x] **Expense & Deduction Tracking:** Track deductible 1099 business expenses to calculate net taxable Schedule C profit
- [x] **User Settings & Dynamic Overdue Tracking:** Configurable sender profile/defaults and automatic overdue invoice alerts
- [x] **Auth:** Single-owner authentication via **Better Auth**
- [x] **Dual-Mode Cloud Hosting:** Remote **Turso** (`libsql`) support, inline JSON Google credentials, and stateless PDF streaming

---

## License

MIT
