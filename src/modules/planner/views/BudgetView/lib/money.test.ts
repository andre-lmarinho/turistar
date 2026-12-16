import { expect, it } from "vitest";

import { isValidAmount, parseAmount, sumCategoryTotals, sumTotal } from "./money";

it.each([
  ["12.50", ".", 12.5],
  ["12.5", ",", 12.5],
  ["12.50", ",", 12.5],
  ["1.234,56", ",", 1234.56],
  ["1,234.56", ".", 1234.56],
  // Valid groups of three after the locale's own thousands separator.
  ["1.234", ",", 1234],
  ["1,234", ".", 1234],
  ["1.234.567", ",", 1234567],
  ["1,234,567", ".", 1234567],
  // The locale's own decimal separator wins, even before three digits.
  ["1,234", ",", 1.234],
  ["1.234", ".", 1.234],
  // Anything else falls back to the other locale's format.
  ["12,50", ".", 12.5],
  ["0.500", ",", 0.5],
  ["0,500", ".", 0.5],
  ["1234.567", ",", 1234.567],
  ["1.234,56", ".", 1234.56],
  ["1,234.56", ",", 1234.56],
  ["1 234,56", ",", 1234.56],
])("parses %s using decimal separator %s", (input, separator, expected) => {
  expect(parseAmount(input, separator)).toBe(expected);
});

it.each(["1.23.456", "1,23,456", "1.234,567.89", "12,5,0", ".", "abc"])(
  "rejects %s in either locale",
  (input) => {
    expect(parseAmount(input, ".")).toBeNaN();
    expect(parseAmount(input, ",")).toBeNaN();
  }
);

it("rejects invalid and non-positive amounts", () => {
  expect(Number.isNaN(parseAmount("abc", "."))).toBe(true);
  expect(isValidAmount(0)).toBe(false);
  expect(isValidAmount(Number.POSITIVE_INFINITY)).toBe(false);
});

it("adds activity budgets and expense entries by category", () => {
  const totals = sumCategoryTotals(
    [{ id: "day-1", label: "Day 1", activities: [{ id: "activity-1", title: "Museum", budget: 40 }] }],
    [{ id: "entry-1", description: "Taxi", category: "transport", amount: 20 }]
  );

  expect(totals.activities).toBe(40);
  expect(totals.transport).toBe(20);
  expect(sumTotal(totals)).toBe(60);
});
