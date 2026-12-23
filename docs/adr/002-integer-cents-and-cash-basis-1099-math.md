# ADR 002: Integer-Cent Currency, Basis-Point Tax Rates, and Cash-Basis 1099 Accounting

## Status

Accepted

## Context

IEEE-754 floating-point arithmetic introduces rounding drift on currency sums and percentage tax set-asides, and US 1099-NEC/1099-K income is taxed on a cash basis (when collected, not when billed).

## Decision

Store all monetary amounts as integer cents (`*_cents`), tax reserve percentages as integer basis points (`taxRateBps`, where `3000 = 30.00%`), and bucket collected income into IRS Form 1040-ES quarters (`Q1: Jan–Mar`, `Q2: Apr–May`, `Q3: Jun–Aug`, `Q4: Sep–Dec`) strictly by `paidDate`.

## Consequences

- **Pros:** Deterministic integer math verified by pure Vitest unit tests in `@solo-ledger/shared` with zero floating-point drift.
- **Cons:** UI forms must convert dollar/percentage inputs to cents/bps at the submission boundary.
