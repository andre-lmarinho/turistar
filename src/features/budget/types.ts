import { z } from "zod";

/** `budget_entries_category_check` in the database lists the same categories. */
export const CATEGORY_KEYS = ["transport", "lodging", "food", "activities", "shopping", "documents"] as const;

export type CategoryKey = (typeof CATEGORY_KEYS)[number];

export const EntryInputSchema = z.object({
  description: z.string(),
  category: z.enum(CATEGORY_KEYS),
  amount: z.number().multipleOf(0.01),
  /** Trip day as YYYY-MM-DD. Without a day, the expense covers the whole trip. */
  day: z.iso.date().nullish(),
});

export const EntrySchema = EntryInputSchema.extend({ id: z.string().trim().min(1) });

export type EntryInput = z.infer<typeof EntryInputSchema>;
export type Entry = z.infer<typeof EntrySchema>;
