import { daysWithBudget, entriesByCategory } from "@/features/budget/fixtures/budget.fixtures";
import type { Entry } from "@/features/budget/types";

import { sumCategoryTotals, sumTotal } from "./lib/money";

export function calculateBreakdown(entries: Entry[], days = daysWithBudget) {
  const totals = sumCategoryTotals(days, entries);
  return { totals, total: sumTotal(totals) };
}

export const allCategoriesBreakdown = calculateBreakdown(entriesByCategory);
export const emptyBreakdown = calculateBreakdown([], []);
export const dominantCategoryBreakdown = calculateBreakdown(
  [
    { id: "dominant", description: "Train tickets", category: "transport", amount: 999 },
    { id: "small-food", description: "Coffee", category: "food", amount: 10 },
  ],
  []
);
export const mixedCategoryBreakdown = calculateBreakdown(
  [
    { id: "some-transport", description: "Metro", category: "transport", amount: 14.5 },
    { id: "some-food", description: "Lunch", category: "food", amount: 32.25 },
  ],
  []
);
export const highValueActivitiesBreakdown = calculateBreakdown([
  {
    id: "high-activities",
    description: "Private guided tours",
    category: "activities",
    amount: 12500.75,
  },
]);
