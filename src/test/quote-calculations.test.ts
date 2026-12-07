import { describe, expect, it } from "vitest";
import { calculateQuoteLineTotalHT, sumQuoteLinesHT } from "@/lib/quote-calculations";

describe("quote calculations", () => {
  it("calculates a line without tax", () => {
    expect(calculateQuoteLineTotalHT({ quantity: 2, unitPrice: 12500 })).toBe(25000);
  });

  it("applies a percentage discount before rounding", () => {
    expect(calculateQuoteLineTotalHT({ quantity: 3, unitPrice: 1000, discountPercent: 12.5 })).toBe(2625);
  });

  it("rounds the line total to two decimal places", () => {
    expect(calculateQuoteLineTotalHT({ quantity: 3, unitPrice: 0.335 })).toBe(1.01);
  });

  it("rejects invalid quantities, prices and discounts", () => {
    expect(() => calculateQuoteLineTotalHT({ quantity: 0, unitPrice: 10 })).toThrow();
    expect(() => calculateQuoteLineTotalHT({ quantity: 1, unitPrice: -1 })).toThrow();
    expect(() => calculateQuoteLineTotalHT({ quantity: 1, unitPrice: 10, discountPercent: 101 })).toThrow();
  });

  it("sums line amounts with currency precision", () => {
    expect(sumQuoteLinesHT([10.1, 20.2, 0.3])).toBe(30.6);
  });
});
