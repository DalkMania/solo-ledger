## SoloLedger

A lightweight, local-first 1099 freelance invoicing and tax-reserve ledger with automated Google Docs PDF generation.
SoloLedger is built for independent contractors who want instant visibility into billed vs. collected (cash-basis) 1099 income, IRS Form 1040-ES quarterly tax set-asides, and one-click invoice PDF generation using customizable Google Docs templates—without the overhead of bloated SaaS tools or heavy Chromium desktop wrappers.

### Key Features

• 1099 Cash-Basis Tax & Income Dashboard: Tracks total billed, collected gross income (recognized by paidDate), safe-to-spend net earnings, and automated tax reserves (basis points precision), visualized with Recharts and grouped into IRS 1040-ES quarterly windows (Q1–Q4).
• Google Docs Template → Local PDF Pipeline: Populates a styled Google Docs invoice template via the Google Docs & Drive APIs, exports a clean single-page PDF to local disk, streams it directly in the browser, and restores template placeholders using structural document coordinates.
• End-to-End Type Safety without Codegen: Single-source-of-truth Drizzle ORM + drizzle-zod schemas power OpenAPI 3.1 validation, interactive Scalar API documentation, and a pre-compiled Hono RPC client (@solo-ledger/api-client) consumed by TanStack Query.
• Deterministic Financial Math: All monetary values are stored and calculated in integer cents, and tax set-aside rates use basis points (bps) to eliminate floating-point rounding drift.

### Architecture Overview

┌──────────────────────────────────────────────────────────────────────┐
│ apps/web (Vite + React) │
│ TanStack Router (file-based) • TanStack Query • Tailwind • Recharts │
└──────────────────────────────────┬───────────────────────────────────┘
│ Typed Hono RPC (hc<AppType>)
│ Vite /api proxy -> :8787
▼
┌──────────────────────────────────────────────────────────────────────┐
│ apps/api (OpenAPIHono + Node) │
│ Zod OpenAPI Validation • Scalar API Reference (/reference) │
├──────────────────────────────────┬───────────────────────────────────┤
│ Drizzle ORM + libSQL │ Adapter Interfaces │
│ SQLite (local.db) / Turso │ DocumentGenerator • PdfStorage │
└──────────────────────────────────┴─────────────────┬─────────────────┘
│
┌───────────────┴───────────────┐
▼ ▼
Google Docs & Drive Local Filesystem
(Template -> PDF Export) (./generated-invoices/\*.pdf)

### Monorepo Structure

solo-ledger/
├── apps/
│ ├── api/ # OpenAPIHono server, Drizzle SQLite schema, & Google Docs/Drive adapters
│ └── web/ # Vite + TanStack Router + TanStack Query + Recharts frontend
├── packages/
│ ├── api-client/ # Pre-built Hono RPC client (.d.ts) for fast frontend type inference
│ ├── eslint-config/ # Shared ESLint flat configuration
│ └── shared/ # Pure domain helpers (cent/bps math, IRS quarterly bucketing, date math)
└── .github/workflows/ # Automated CI checks (typecheck, lint, test, build)

### Engineering Highlights & Design Decisions

1. Local-First Web Stack over Electron / Next.js: Running a standalone Hono API paired with a Vite + TanStack SPA avoids bundling a 150MB+ Chromium runtime while keeping clean client/server boundaries ready for cloud deployment (Turso + Better Auth) with zero UI rewrites.
2. Adapter Pattern & In-Memory SQLite Testing: External side effects (DocumentGenerator and PdfStorage) are injected via TypeScript interfaces. Integration tests spin up isolated :memory: libSQL databases, apply real Drizzle migrations, and assert full HTTP flows using Hono's testClient with lightweight fakes.
3. Structural Coordinate Template Restoration: Instead of relying on text-search rollbacks—which can collide when multiple invoice fields share identical values—GoogleDocsGenerator snapshots structural (segmentId, tableIndex, rowIndex, cellIndex, paragraphIndex) coordinates prior to editing and restores placeholders in reverse index order.

### Local Setup

#### Prerequisites

• Node.js 22+
• pnpm 9+
• A Google Cloud project with the Google Drive API and Google Docs API enabled, plus a Service Account JSON key.

#### 1. Install Dependencies

bash
pnpm install
Use code with caution.

#### 2. Configure Environment Variables

Create apps/api/.env:
env
PORT=8787
DATABASE_URL=file:local.db
INVOICES_OUTPUT_DIR=./generated-invoices
GOOGLE_SERVICE_ACCOUNT_KEY_PATH=./service-account.json
GOOGLE_TEMPLATE_DOC_ID=your-google-doc-template-id
Use code with caution.
Place your Service Account JSON key at apps/api/service-account.json and share your Google Doc invoice template with the Service Account's client_email as Editor.

Supported Google Doc Template Placeholders

• Header / Metadata: {{INVOICE_NUMBER}}, {{ISSUE_DATE}}, {{DUE_DATE}}
• Client Details: {{CLIENT_NAME}}, {{CLIENT_COMPANY}}, {{CLIENT_EMAIL}}, {{CLIENT_ADDRESS}}, {{CLIENT_CITY}}, {{CLIENT_STATE}}, {{CLIENT_ZIP}}
• Line Items (Rows 1–5): {{ITEM_1_TITLE}}, {{ITEM_1_QTY}}, {{ITEM_1_PRICE}}, {{ITEM_1_AMOUNT}} (through ITEM*5*\*)
• Totals: {{SUBTOTAL}}, {{TOTAL}}

#### 3. Run Database Migrations & Build Client Types

bash
pnpm --filter @solo-ledger/api db:migrate
pnpm --filter @solo-ledger/api-client build
Use code with caution.

#### 4. Start Development Servers

bash
pnpm dev
Use code with caution.
• Web Dashboard: http://localhost:5173
• Interactive OpenAPI Docs (Scalar): http://localhost:8787/reference
• OpenAPI 3.1 JSON Spec: http://localhost:8787/doc

#### Scripts

Command Description
pnpm dev
Starts the Hono API (:8787), api-client type watcher, and Vite frontend (:5173) in parallel
pnpm test
Runs unit tests (@solo-ledger/shared) and in-memory SQLite integration tests (@solo-ledger/api)
pnpm typecheck
Runs strict TypeScript checks across all apps and packages
pnpm lint
Lints the entire monorepo using the shared ESLint flat config
pnpm build
Compiles all packages and builds the production frontend bundle

### Roadmap

• [ ] Cloud Deployment & Auth: Connect to remote Turso database and add Better Auth single-user authentication
• [ ] Expense & Deduction Tracking: Track deductible 1099 business expenses to calculate net taxable Schedule C profit
• [ ] Client Revenue Concentration Chart: Add client breakdown visualization to the 1099 overview dashboard
