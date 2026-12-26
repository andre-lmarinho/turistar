import { expect, it } from "vitest";
import type { Activity } from "@/features/activity/types";

import { parseAmount, sumCategoryTotals, sumTotal } from "./money";

it.each([
  ["1234", 1234],
  ["1.234", 1234],
  ["1,234", 1234],
  ["1.234.567", 1234567],
  ["1,234,567", 1234567],
  ["12.5", 12.5],
  ["12,50", 12.5],
  ["0,50", 0.5],
  ["1234.56", 1234.56],
  ["1.234,56", 1234.56],
  ["1,234.56", 1234.56],
  ["1 234,56", 1234.56],
  ["12,", 12],
  [".5", 0.5],
])("parses %s", (input, expected) => {
  expect(parseAmount(input)).toBe(expected);
});

it.each([
  "1234,567",
  "1,2345",
  "0.500",
  "1,23,456",
  "1.234,567.89",
  "1.234.56",
  "1.234,567",
  "12,5,0",
  ".",
  "-5",
  "abc",
])("rejects %s", (input) => {
  expect(parseAmount(input)).toBeNaN();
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

it("counts a stay as lodging, and a flight as transport", () => {
  const activities: Activity[] = [
    { id: "hotel", title: "Hotel", budget: 300, nights: 2 },
    { id: "flight", title: "Flight", budget: 150, transport: "flight" },
  ];
  const totals = sumCategoryTotals([{ id: "2027-04-10", label: "", activities }], []);
  expect(totals).toMatchObject({ lodging: 300, transport: 150, activities: 0 });
});
