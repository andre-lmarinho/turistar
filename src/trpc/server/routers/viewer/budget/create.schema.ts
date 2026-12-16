import { z } from "zod";

const budgetEntrySchema = z.object({
  amount: z.number().finite().multipleOf(0.01),
  category: z.enum(["transport", "lodging", "food", "activities", "shopping", "documents"]),
  description: z.string(),
  day: z.iso.date().nullish(),
});

export const createBudgetEntrySchema = z.object({
  planId: z.string().trim().min(1),
  payload: budgetEntrySchema,
});

export type CreateBudgetEntryInput = z.infer<typeof createBudgetEntrySchema>;
