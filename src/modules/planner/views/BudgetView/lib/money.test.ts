import { expect, it } from "vitest";

import { isValidAmount, parseAmount, sumCategoryTotals, sumTotal } from "./money";

it.each([
  ["12.50", ".", 12.5],
  ["12.5", ",", 12.5],
  ["12.50", ",", 12.5],
  ["1.234,56", ",", 1234.56],
  ["1,234.56", ".", 1234.56],
])("parses %s using decimal separator %s", (input, separator, expected) => {
  expect(parseAmount(input, separator)).toBe(expected);
});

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
