import type { DayPlan } from "@/features/activity/types";
import type { Entry } from "@/features/budget/types";
import { type CategoryTotals, emptyCategoryTotals } from "@/features/budget/types";

/** Plain digits, or thousands in groups of three, then up to two decimals after the other separator. */
const AMOUNT =
  /^(?:\d*[.,]?\d{0,2}|[1-9]\d{0,2}(?:,\d{3})+(?:\.\d{0,2})?|[1-9]\d{0,2}(?:\.\d{3})+(?:,\d{0,2})?)$/;

/**
 * Parses a typed amount the same way in every language: "1.234" and "1,234" are 1234,
 * "12.5" and "12,50" are 12.5. Returns NaN for anything else, such as "1234,567".
 */
export function parseAmount(input: string): number {
  const compact = input.replace(/\s/g, "");
  if (!AMOUNT.test(compact)) return Number.NaN;
  // Decimals stop at two digits, so a separator before three digits groups thousands.
  return Number(compact.replace(/[.,](?=\d{3})/g, "").replace(",", "."));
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
