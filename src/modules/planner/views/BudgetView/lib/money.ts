import type { DayPlan } from "@/features/activity/types";
import type { Entry } from "@/features/budget/types";
import { type CategoryTotals, emptyCategoryTotals } from "@/features/budget/types";

/** "1,234.56" format: thousands are optional, but must form groups of three after a leading 1-9. */
const POINT_DECIMAL = /^(?:[1-9]\d{0,2}(?:,\d{3})+|\d*)(?:\.\d*)?$/;

const swapSeparators = (value: string) => value.replace(/[.,]/g, (char) => (char === "," ? "." : ","));

/**
 * Parses user input in the locale's number format, falling back to the other separator's format
 * when it does not fit: with ",", "1.234" is 1234 and "12.5" is 12.5.
 * Returns NaN when the input fits neither format.
 */
export function parseAmount(input: string, decimalSeparator: string): number {
  const compact = input.replace(/\s/g, "");
  const local = decimalSeparator === "," ? swapSeparators(compact) : compact;
  const match = [local, swapSeparators(local)].find((value) => POINT_DECIMAL.test(value));
  return match === undefined ? Number.NaN : Number(match.replace(/,/g, ""));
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
