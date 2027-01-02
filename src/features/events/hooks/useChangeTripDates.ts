"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { eachDayOfInterval } from "date-fns";

import type { TripRange } from "@/features/plan/types";
import { useTRPC } from "@/trpc/client";

import { toEventInserts } from "../lib/collaborationEngine";
import { normalizeItinerary } from "../lib/eventReducer";
import { changeDateRangeOperations } from "../lib/planOperations";

const MAX_ATTEMPTS = 3;

/** Changes the dates of a trip that is not open. An open trip queues the change in `usePlanCollaboration`. */
export function useChangeTripDates(planId: string) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const append = useMutation(trpc.viewer.events.append.mutationOptions());

  return async ({ from, to }: TripRange) => {
    const dates = eachDayOfInterval({ start: from, end: to });
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const snapshot = await queryClient.fetchQuery(
        trpc.viewer.events.snapshot.queryOptions({ planId }, { staleTime: 0 })
      );
      const operations = changeDateRangeOperations(normalizeItinerary(snapshot).days, dates);
      const { events } = await append.mutateAsync({
        planId,
        baseVersion: snapshot.version,
        events: toEventInserts(operations),
      });
      // An empty answer means that someone else changed the trip first.
      if (events.length > 0) return;
    }
    throw new Error(
      `Unable to change trip dates: planId=${planId}, conflicts after ${MAX_ATTEMPTS} attempts`
    );
  };
}
