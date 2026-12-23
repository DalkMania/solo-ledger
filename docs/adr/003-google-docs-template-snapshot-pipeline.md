# ADR 003: In-Place Google Docs Template Population with Structural Coordinate Restoration

## Status

Accepted

## Context

Google Service Accounts have `0 GB` of personal Drive storage quota (`storageQuotaExceeded` on `files.create` / `files.copy`), and headless browser PDF rendering (Puppeteer/Playwright) adds heavy binary dependencies.

## Decision

Edit a user-owned, Service-Account-shared Google Doc template in place via `documents.batchUpdate`, export the rendered PDF via `drive.files.export`, and restore the template in a `finally` block using a pre-edit structural snapshot (`segmentId`, recursive `tablePath`, `paragraphIndex`) rather than text-search replacement.

## Consequences

- **Pros:** Zero Google Drive storage quota consumed, rich WYSIWYG invoice styling in Google Docs, and 100% collision-free restoration even when multiple fields share identical values.
- **Cons:** Document generation is serialized per template ID (acceptable for a single-user ledger) and abstracted behind a `DocumentGenerator` interface so tests run completely offline.
