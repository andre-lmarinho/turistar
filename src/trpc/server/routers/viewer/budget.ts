import { z } from "zod";

import { BudgetRepository } from "@/features/budget/repositories/BudgetRepository";
import { EntryInputSchema, EntrySchema } from "@/features/budget/types";

import { authedProcedure } from "../../procedures/authedProcedure";
import { planProcedure } from "../../procedures/planProcedure";
import { router } from "../../trpc";

export const budgetRouter = router({
  entries: planProcedure.query(({ ctx, input }) =>
    new BudgetRepository(ctx.supabase).fetchEntries(input.planId)
  ),
  createEntry: planProcedure
    .input(z.object({ entry: EntryInputSchema }))
    .mutation(({ ctx, input }) => new BudgetRepository(ctx.supabase).createEntry(input.planId, input.entry)),
  updateEntry: authedProcedure
    .input(z.object({ entry: EntrySchema }))
    .mutation(({ ctx, input }) => new BudgetRepository(ctx.supabase).updateEntry(input.entry)),
  deleteEntry: authedProcedure
    .input(z.object({ entryId: z.string().trim().min(1) }))
    .mutation(({ ctx, input }) => new BudgetRepository(ctx.supabase).deleteEntry(input.entryId)),
});
