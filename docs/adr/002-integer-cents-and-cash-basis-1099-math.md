# ADR 002: Integer-Cent Currency, Basis-Point Tax Rates, and Cash-Basis 1099 Accounting

## Status

Accepted

## Context

IEEE-754 floating-point arithmetic introduces rounding drift on currency sums, partial business-use deductions, and percentage tax set-asides. Additionally, US 1099-NEC/1099-K income and Schedule C business expenses are recognized on a cash basis (when collected or paid, not when billed or accrued).

## Decision

Store all monetary amounts as integer cents (`*_cents`), tax reserve rates (`taxRateBps`, where `3000 = 30.00%`) and expense business-use percentages (`businessUseBps`, where `10000 = 100.00%`) as integer basis points, and bucket both collected income (`paidDate`) and deductible expenses (`expenseDate`) into IRS Form 1040-ES quarters (`Q1: Jan–Mar`, `Q2: Apr–May`, `Q3: Jun–Aug`, `Q4: Sep–Dec`) to compute net Schedule C profit (`Math.max(0, collectedCents - deductibleExpensesCents)`) before calculating tax reserves.

## Consequences

- **Pros:** Deterministic integer math for gross income, deductible write-offs, net profit, and quarterly tax set-asides verified by pure Vitest unit tests in `@solo-ledger/shared` with zero floating-point drift.
- **Cons:** UI forms must convert dollar and percentage inputs to integer cents and basis points at the submission boundary.
