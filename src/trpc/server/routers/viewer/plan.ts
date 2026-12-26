import { getLocale } from "next-intl/server";

import { DEFAULT_CURRENCY } from "@/features/plan/lib/defaultCurrency";
import { createPlanService } from "@/features/plan/services/PlanService";
import { NewTripSchema, TripChangesSchema } from "@/features/plan/types";

import { authedProcedure } from "../../procedures/authedProcedure";
import { planProcedure } from "../../procedures/planProcedure";
import { router } from "../../trpc";

export const planRouter = router({
  create: authedProcedure
    .input(NewTripSchema)
    .mutation(async ({ ctx, input }) =>
      createPlanService(ctx.supabase, ctx.viewer).createPlan(input, DEFAULT_CURRENCY[await getLocale()])
    ),
  update: planProcedure
    .input(TripChangesSchema)
    .mutation(({ ctx, input: { planId, ...changes } }) =>
      createPlanService(ctx.supabase, ctx.viewer).updatePlan(planId, changes)
    ),
  delete: planProcedure.mutation(({ ctx, input }) =>
    createPlanService(ctx.supabase, ctx.viewer).deletePlan(input.planId)
  ),
});
