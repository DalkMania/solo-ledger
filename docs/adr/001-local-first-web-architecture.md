# ADR 001: Local-First Web Architecture over Electron or Next.js

## Status

Accepted

## Context

SoloLedger needs to run locally with zero cloud hosting cost for single-user 1099 tracking while maintaining a clean migration path to remote libSQL (Turso) and multi-device access.

## Decision

Build a decoupled monorepo with a Node.js + OpenAPIHono backend (`apps/api`) and a Vite + TanStack Router SPA (`apps/web`) connected via a pre-compiled Hono RPC client (`@solo-ledger/api-client`).

## Consequences

- **Pros:** Avoids bundling a ~150MB Chromium runtime (Electron), keeps frontend typechecking fast via pre-built `.d.ts` files, and allows deploying `apps/api` to any Node/edge runtime with zero UI rewrites.
- **Cons:** Requires running two dev processes (`api` and `web`), mitigated by parallel `pnpm dev` scripts and Vite's `/api` dev proxy.
