export interface Entry {
  id: string;
  description: string;
  category: CategoryKey;
  amount: number;
  /** Trip day as YYYY-MM-DD. Without a day, the expense covers the whole trip. */
  day?: string | null;
}

export interface BudgetQueryResult {
  budget: number;
  entries: Entry[];
}

export const CATEGORY_KEYS = ["transport", "lodging", "food", "activities", "shopping", "documents"] as const;

export type CategoryKey = (typeof CATEGORY_KEYS)[number];

export type CategoryTotals = Record<CategoryKey, number>;

export function emptyCategoryTotals(): CategoryTotals {
  return { transport: 0, lodging: 0, food: 0, activities: 0, shopping: 0, documents: 0 };
}
