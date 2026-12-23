"use client";

import { eachDayOfInterval, isValid, parseISO } from "date-fns";
import { useCallback, useMemo } from "react";
import type { DateRange } from "react-day-picker";

import { midpoint } from "@/features/activity/lib/gapOrdering";
import type { Activity, DayPlan } from "@/features/activity/types";
import { usePlanCollaboration } from "@/features/events/hooks/usePlanCollaboration";
import {
  type ActivityDestination,
  changeDateRangeOperations,
  moveActivityOperation,
} from "@/features/events/lib/planOperations";

/** The shared itinerary of a plan, and every way to edit it. */
export function usePlannerDocument(planId: string, initialDays: DayPlan[]) {
  const { dispatch, ...document } = usePlanCollaboration(planId, initialDays);
  const { days } = document;

  const createActivity = useCallback(
    (dayId: string, activity: Activity) =>
      dispatch((current) => {
        const day = current.find((candidate) => candidate.id === dayId);
        if (!day) return [];
        const position = midpoint(day.activities.at(-1)?.position);
        return [{ type: "activity.created", payload: { dayId, activity, position } }];
      }),
    [dispatch]
  );
  const updateActivity = useCallback(
    (activityId: string, patch: Partial<Activity>) => {
      dispatch(() => [
        {
          type: "activity.updated",
          payload: {
            activityId,
            patch: {
              ...patch,
              ...("latitude" in patch && { latitude: patch.latitude ?? null }),
              ...("longitude" in patch && { longitude: patch.longitude ?? null }),
            },
          },
        },
      ]);
    },
    [dispatch]
  );
  const deleteActivity = useCallback(
    (activityId: string) => {
      dispatch(() => [{ type: "activity.deleted", payload: { activityId } }]);
    },
    [dispatch]
  );
  const moveActivity = useCallback(
    (activityId: string, destination: ActivityDestination) => {
      dispatch((current) => moveActivityOperation(current, activityId, destination));
    },
    [dispatch]
  );

  const range = useMemo(() => {
    const from = parseISO(days[0]?.id ?? "");
    const to = parseISO(days.at(-1)?.id ?? "");
    return isValid(from) && isValid(to) ? { from, to } : undefined;
  }, [days]);

  const changeRange = useCallback(
    ({ from, to = from }: DateRange) =>
      from !== undefined &&
      to !== undefined &&
      dispatch((current) => changeDateRangeOperations(current, eachDayOfInterval({ start: from, end: to }))),
    [dispatch]
  );

  return {
    ...document,
    range,
    changeRange,
    createActivity,
    updateActivity,
    deleteActivity,
    moveActivity,
  };
}
