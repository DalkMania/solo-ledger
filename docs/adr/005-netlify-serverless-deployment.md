# ADR 005 — Dual-Mode Serverless Deployment on Netlify with Turso and Netlify Blobs

## Status
Accepted (December 2026)

## Context
SoloLedger was built local-first (local SQLite via `file:local.db` and local disk PDF storage) so it works offline with zero recurring infrastructure costs. However, running the app on a custom subdomain (`https://niklasdahlqvist.com`) for on-the-go invoicing requires:
1. Durable remote SQLite persistence across ephemeral serverless invocations.
2. Persistent PDF storage across cold starts without relying on local disk writes.
3. Same-origin hosting for both the TanStack Start SSR frontend and the Hono API so Better Auth session cookies work natively without cross-origin CORS complexity.
4. Deterministic `esbuild` bundling of a `pnpm` workspace monorepo (`@solo-ledger/shared`, `@solo-ledger/env`) inside Netlify Functions.

## Decision
1. **Same-Origin Netlify Functions (`ssr` + `api`)**:
   - Pre-bundle the TanStack Start SSR server (`apps/web/dist/server/server.js` with `ssr.noExternal: true`) and mount it via `netlify/functions/ssr.ts` (`/*` rewrite).
   - Pre-bundle the Hono API (`apps/api/src/netlify.ts`) via `esbuild` (`apps/api/dist/netlify.mjs`) and mount it via `netlify/functions/api.ts` (`/api/*` rewrite), sharing the exact `https://niklasdahlqvist.com` origin.
2. **Remote Turso (`@libsql/client/web`)**:
   - Use Turso (`libsql://`) for remote SQLite storage and alias `@libsql/client` to `@libsql/client/web` in the serverless bundle so HTTP/WebSocket queries run cleanly without native binary dependencies.
3. **Hexagonal `PdfStorage` Adapter (`STORAGE_DRIVER="netlify-blobs"`)**:
   - Extend the `PdfStorage` adapter factory (`local`, `memory`, `netlify-blobs`) with `NetlifyBlobsPdfStorage` (`@netlify/blobs`), persisting exported invoice PDFs durably in Netlify Blobs while keeping local disk and in-memory drivers intact for local development and tests.

## Consequences
- **Zero-Cost, Zero-Maintenance Cloud Hosting**: Runs on Netlify's free tier + Turso while preserving 100% local-first offline capability via environment variables.
- **First-Party Session Security**: Serving frontend and `/api/*` under a single origin keeps Better Auth cookies strictly first-party (`SameSite=Lax`, `Secure`).
- **Clean Separation of Concerns**: Storage providers (`local`, `memory`, `netlify-blobs`) remain isolated behind a single `PdfStorage` interface with zero route-handler changes.
