import type { DayPlan } from "@/features/activity/types";
import type { CategoryKey, Entry } from "@/features/budget/types";
import { CATEGORY_KEYS } from "@/features/budget/types";

/** The other categories cover the whole trip. */
const ENTRY_DAYS: Partial<Record<CategoryKey, string>> = {
  food: "2026-12-07",
  activities: "2026-12-08",
  shopping: "2026-12-08",
};

export const entriesByCategory: Entry[] = CATEGORY_KEYS.map((category, index) => ({
  id: `entry-${category}`,
  description:
    category === "lodging"
      ? "A very long description for a small family-run hotel near the historic city center"
      : `Sample ${category}`,
  category,
  amount: 10 * (index + 1) + 0.5,
  day: ENTRY_DAYS[category] ?? null,
}));

export const longDescriptionEntry: Entry = {
  id: "entry-long",
  description: "Airport transfer with a very long description that should wrap in the list",
  category: "transport",
  amount: 1234.56,
};

export const daysWithBudget: DayPlan[] = [
  {
    id: "2026-12-07",
    label: "Day 1",
    activities: [
      { id: "activity-1", title: "Guided city walk", budget: 42.5 },
      { id: "activity-2", title: "Gallery visit", budget: 18 },
    ],
  },
  {
    id: "2026-12-08",
    label: "Day 2",
    activities: [{ id: "activity-3", title: "Cooking class", budget: 75 }],
  },
];
