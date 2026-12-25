# ADR 004: Self-Hosted Single-Owner Auth with Better Auth

## Status

Accepted

## Context

SoloLedger requires session protection across both Hono endpoints and TanStack Start SSR routes without external SaaS auth fees or third-party account dashboards.

## Decision

Embed Better Auth directly inside the Hono API using the Drizzle SQLite adapter and restrict registration via a database hook matching `OWNER_EMAIL`.

## Consequences

- **Pros:** Zero external auth dependencies, seamless SSR cookie forwarding, and local SQLite persistence ready for Turso.
- **Cons:** Requires forwarding request cookies explicitly inside TanStack Start server loaders and fetch wrappers.
