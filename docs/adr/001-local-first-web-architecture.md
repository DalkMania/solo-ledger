# ADR 001: Local-First Web Architecture over Electron or Next.js

## Status

Accepted

## Context

SoloLedger needs to run locally with zero cloud hosting cost for single-user 1099 tracking while maintaining a clean migration path to remote libSQL (Turso) and multi-device access. We also want full-stack SSR data loading, type-safe routing, and clean document shell management without coupling core API and PDF pipeline logic to a monolithic meta-framework.

## Decision

Build a decoupled pnpm monorepo with a Node.js + OpenAPIHono backend (`apps/api`) and a TanStack Start SSR frontend (`apps/web`) connected via a typed Hono RPC client (`@solo-ledger/api-client`), shared domain schemas (`@solo-ledger/shared`), and runtime-scoped environment validation (`@solo-ledger/env`).

## Consequences

- **Pros:**
  - Avoids bundling a ~150MB Chromium runtime (Electron) while providing SSR route loaders and unified HTML shell management (`__root.tsx`) via TanStack Start.
  - Eliminates intermediate build steps for internal packages (`@solo-ledger/shared`, `@solo-ledger/api-client`, `@solo-ledger/env`) by exporting TypeScript source directly.
  - Keeps `apps/api` completely decoupled so it can deploy to any Node or edge runtime (and expose OpenAPI/Scalar docs) with zero UI rewrites.
- **Cons:**
  - Requires running two dev processes (`api` on `:8787` and `web` on `:3000`), mitigated by parallel `pnpm dev` scripts, SSR `API_URL` resolution, and Vite's `/api` dev proxy.
