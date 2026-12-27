import { type ActivityKind, activityKind } from "@/features/activity/lib/activityKind";
import type { Activity, DayPlan } from "@/features/activity/types";
import type { CategoryKey, Entry } from "@/features/budget/types";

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
  return Number(compact.replace(/[.,](?=\d{3})/g, "").replace(",", "."));
}

export type CategoryTotals = Record<CategoryKey, number>;

const KIND_CATEGORIES: Record<ActivityKind, CategoryKey> = {
  activity: "activities",
  stay: "lodging",
  transport: "transport",
};

/** Where the cost of an activity goes. */
export const activityCategory = (activity: Activity) => KIND_CATEGORIES[activityKind(activity)];

export function sumCategoryTotals(days: DayPlan[], entries: Entry[]): CategoryTotals {
  const totals: CategoryTotals = {
    transport: 0,
    lodging: 0,
    food: 0,
    activities: 0,
    shopping: 0,
    documents: 0,
  };

  for (const day of days) {
    for (const activity of day.activities) {
      totals[activityCategory(activity)] += activity.budget ?? 0;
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
