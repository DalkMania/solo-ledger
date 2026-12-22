import { describe, expect, it } from "vitest";

import {
  addDaysToIsoDate,
  calculateLineTotalCents,
  calculateSubtotalCents,
  calculateTaxReserveCents,
  getIrsEstimatedTaxQuarter,
} from "./tax.js";

describe("1099 currency & tax math", () => {
  it("calculates fractional hours in integer cents without float drift", () => {
    expect(calculateLineTotalCents({ quantity: 1.5, unitPriceCents: 12500 })).toBe(18750);
  });

  it("sums multiple line items accurately", () => {
    const subtotal = calculateSubtotalCents([
      { quantity: 10, unitPriceCents: 15000 },
      { quantity: 2.5, unitPriceCents: 10000 },
    ]);
    expect(subtotal).toBe(175000);
  });

  it("computes tax reserve using basis points", () => {
    expect(calculateTaxReserveCents(250000, 2850)).toBe(71250);
  });

  it("buckets dates into uneven IRS 1040-ES estimated tax quarters", () => {
    expect(getIrsEstimatedTaxQuarter("2026-03-31")).toEqual({ taxYear: 2026, quarter: "Q1" });
    expect(getIrsEstimatedTaxQuarter("2026-04-01")).toEqual({ taxYear: 2026, quarter: "Q2" });
    expect(getIrsEstimatedTaxQuarter("2026-06-01")).toEqual({ taxYear: 2026, quarter: "Q3" });
    expect(getIrsEstimatedTaxQuarter("2026-09-01")).toEqual({ taxYear: 2026, quarter: "Q4" });
  });

  it("adds days to ISO dates cleanly across month and year boundaries", () => {
    expect(addDaysToIsoDate("2026-03-25", 10)).toBe("2026-04-04");
    expect(addDaysToIsoDate("2026-12-26", 10)).toBe("2027-01-05");
  });
});
