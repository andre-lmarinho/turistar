"use client";

import { eachDayOfInterval, isValid, parseISO } from "date-fns";
import { useCallback, useMemo } from "react";
import type { DateRange } from "react-day-picker";

import { activityGroups } from "@/features/activity/lib/dayOperations";
import { midpoint } from "@/features/activity/lib/gapOrdering";
import type { Activity, Itinerary } from "@/features/activity/types";
import { type OpenedPlan, usePlanCollaboration } from "@/features/events/hooks/usePlanCollaboration";
import {
  type ActivityDestination,
  type ActivityMove,
  changeDateRangeOperations,
  moveActivitiesOperations,
  moveActivityOperation,
  undoMovesOperations,
} from "@/features/events/lib/planOperations";

export function usePlannerDocument(plan: OpenedPlan) {
  const { dispatch, ...document } = usePlanCollaboration(plan);
  const { days } = document;

  const createActivity = useCallback(
    (dayId: string, activity: Activity) =>
      dispatch((current) => {
        const group = activityGroups(current).find((candidate) => candidate.id === dayId);
        if (!group) return [];
        const position = midpoint(group.activities.at(-1)?.position);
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
      dispatch((current) => moveActivityOperation(activityGroups(current), activityId, destination));
    },
    [dispatch]
  );

  /** Moves several activities at once. Returns what puts them back, or null when nothing moved. */
  const moveActivities = useCallback(
    (moves: ActivityMove[]) => {
      let before: Itinerary = { days: [], ideas: [] };
      const moved = dispatch((current) => {
        before = current;
        return moveActivitiesOperations(current, moves);
      });
      if (!moved) return null;
      return () => dispatch((current) => undoMovesOperations(before, moves, current));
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
      dispatch(({ days }) => changeDateRangeOperations(days, eachDayOfInterval({ start: from, end: to }))),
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
    moveActivities,
  };
}
