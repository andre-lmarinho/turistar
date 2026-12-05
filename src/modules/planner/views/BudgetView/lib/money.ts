import type { DayPlan } from "@/features/activity/types";
import type { Entry } from "@/features/budget/types";
import { type CategoryTotals, emptyCategoryTotals } from "@/features/budget/types";

/**
 * Parses user input with the locale's decimal separator.
 * Returns NaN when the input cannot be parsed.
 */

export function parseAmount(input: string, decimalSeparator: string): number {
  const compact = input.trim().replace(/\s/g, "");
  const normalized =
    decimalSeparator === "," && compact.includes(",")
      ? compact.replace(/\./g, "").replace(",", ".")
      : decimalSeparator === ","
        ? compact
        : compact.replace(/,/g, "");
  return Number(normalized);
}

export function isValidAmount(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

export function sumCategoryTotals(days: DayPlan[], entries: Entry[]): CategoryTotals {
  const totals = emptyCategoryTotals();

  for (const day of days) {
    for (const activity of day.activities) {
      totals.activities += activity.budget ?? 0;
    }
  }

  for (const entry of entries) {
    totals[entry.category] += entry.amount;
  }

  return totals;
}

export function sumTotal(totals: CategoryTotals): number {
  return Object.values(totals).reduce((sum, value) => sum + value, 0);
}
