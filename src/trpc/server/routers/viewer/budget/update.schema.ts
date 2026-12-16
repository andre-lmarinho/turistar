import { z } from "zod";

const budgetEntrySchema = z.object({
  id: z.string().trim().min(1),
  amount: z.number().finite().multipleOf(0.01),
  category: z.enum(["transport", "lodging", "food", "activities", "shopping", "documents"]),
  description: z.string(),
  day: z.iso.date().nullish(),
});

export const updateBudgetEntrySchema = z.object({
  entry: budgetEntrySchema,
});

export type UpdateBudgetEntryInput = z.infer<typeof updateBudgetEntrySchema>;
