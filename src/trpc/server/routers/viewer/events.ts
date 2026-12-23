import { z } from "zod";

import { EventsRepository } from "@/features/events/repositories/EventsRepository";
import { appendEvents } from "@/features/events/services/appendEvents";
import { EventInsertSchema } from "@/features/events/types";

import { planProcedure } from "../../procedures/planProcedure";
import { router } from "../../trpc";

const versionSchema = z.number().int().nonnegative();

export const eventsRouter = router({
  snapshot: planProcedure.query(({ ctx, input }) =>
    new EventsRepository(ctx.supabase).fetchSnapshot(input.planId)
  ),
  list: planProcedure
    .input(z.object({ sinceVersion: versionSchema }))
    .query(({ ctx, input }) =>
      new EventsRepository(ctx.supabase).fetchEvents(input.planId, input.sinceVersion)
    ),
  append: planProcedure
    .input(z.object({ baseVersion: versionSchema, events: z.array(EventInsertSchema).min(1) }))
    .mutation(({ ctx, input }) =>
      appendEvents(new EventsRepository(ctx.supabase), input.planId, input.baseVersion, input.events)
    ),
});
