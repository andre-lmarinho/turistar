import { getLocale } from "next-intl/server";
import { z } from "zod";

import { uploadTripPhoto } from "@/features/activity/services/tripPhotos";
import { DEFAULT_CURRENCY } from "@/features/plan/lib/defaultCurrency";
import { createPlanService } from "@/features/plan/services/PlanService";
import { NewTripSchema, TripChangesSchema } from "@/features/plan/types";
import { PhotoSchema } from "@/lib/storage/photoSchema";

import { authedProcedure } from "../../procedures/authedProcedure";
import { planProcedure } from "../../procedures/planProcedure";
import { router } from "../../trpc";

export const planRouter = router({
  create: authedProcedure
    .input(NewTripSchema)
    .mutation(async ({ ctx, input }) =>
      createPlanService(ctx.supabase, ctx.viewer).createPlan(input, DEFAULT_CURRENCY[await getLocale()])
    ),
  settings: planProcedure.query(({ ctx, input }) =>
    createPlanService(ctx.supabase, ctx.viewer).getTripSettings(input.planId)
  ),
  update: planProcedure
    .input(TripChangesSchema)
    .mutation(({ ctx, input: { planId, ...changes } }) =>
      createPlanService(ctx.supabase, ctx.viewer).updatePlan(planId, changes)
    ),
  /** The photo shows once an activity takes the returned path. */
  addPhoto: planProcedure.input(z.object({ image: PhotoSchema })).mutation(async ({ ctx, input }) => ({
    photo: await uploadTripPhoto(ctx.supabase, input.planId, input.image),
  })),
  delete: planProcedure.mutation(({ ctx, input }) =>
    createPlanService(ctx.supabase, ctx.viewer).deletePlan(input.planId)
  ),
});
