import { activityGroups, formatDay } from "@/features/activity/lib/dayOperations";
import { midpoint, POSITION_SCALE } from "@/features/activity/lib/gapOrdering";
import { addNights, isStay, nightsBetween } from "@/features/activity/lib/stays";
import type { Activity, ActivityGroup, DayPlan, Itinerary } from "@/features/activity/types";
import type { PlanOperation } from "../types";
import { applyEvent, normalizeItinerary } from "./eventReducer";

export interface ActivityDestination {
  /** A day, or `IDEAS_ID`. */
  toDayId: string;
  beforeActivityId?: string;
}

export type ActivityMove = ActivityDestination & { activityId: string };

/** Without an activity to go before, the position is the last one. */
export function positionBefore(activities: Activity[], beforeActivityId?: string): string {
  const index = activities.findIndex(({ id }) => id === beforeActivityId);
  return index < 0
    ? midpoint(activities.at(-1)?.position)
    : midpoint(activities[index - 1]?.position, activities[index].position);
}

export function moveActivityOperation(
  groups: ActivityGroup[],
  activityId: string,
  { toDayId, beforeActivityId }: ActivityDestination
): PlanOperation[] {
  const source = groups.find((group) => group.activities.some((activity) => activity.id === activityId));
  const destination = groups.find((group) => group.id === toDayId);
  if (!source || !destination || beforeActivityId === activityId) return [];
  const remaining = destination.activities.filter((activity) => activity.id !== activityId);
  const beforeIndex = remaining.findIndex((activity) => activity.id === beforeActivityId);
  const index = beforeIndex < 0 ? remaining.length : beforeIndex;
  if (source === destination && destination.activities[index]?.id === activityId) return [];
  return [
    {
      type: "activity.moved",
      payload: {
        activityId,
        fromDayId: source.id,
        toDayId,
        position: positionBefore(remaining, beforeActivityId),
      },
    },
  ];
}

/** Each move sees the moves before it. */
export function moveActivitiesOperations(itinerary: Itinerary, moves: ActivityMove[]): PlanOperation[] {
  const operations: PlanOperation[] = [];
  let projected = itinerary;
  for (const { activityId, ...destination } of moves) {
    for (const operation of moveActivityOperation(activityGroups(projected), activityId, destination)) {
      operations.push(operation);
      projected = applyEvent(projected, operation);
    }
  }
  return operations;
}

/** Puts activities back where they were. Leaves alone what someone else moved again or deleted. */
export function undoMovesOperations(
  before: Itinerary,
  moves: ActivityMove[],
  current: Itinerary
): PlanOperation[] {
  const groupsBefore = activityGroups(normalizeItinerary(before));
  const currentGroups = activityGroups(current);
  return moves.flatMap(({ activityId, toDayId }) => {
    const has = ({ activities }: ActivityGroup) => activities.some(({ id }) => id === activityId);
    const source = groupsBefore.find(has);
    const position = source?.activities.find(({ id }) => id === activityId)?.position;
    if (!source || !position || currentGroups.find(has)?.id !== toDayId) return [];
    return [
      {
        type: "activity.moved",
        payload: { activityId, fromDayId: toDayId, toDayId: source.id, position },
      },
    ];
  });
}

/**
 * Preserve activities by trip-day when shifting dates, or by calendar date when resizing.
 * `sync_plan_dates_from_snapshot` in the database moves expenses by the same rule.
 */
export function changeDateRangeOperations(days: DayPlan[], dates: Date[]): PlanOperation[] {
  const targets = dates.map(formatDay);
  const targetIds = new Set(targets.map((day) => day.id));
  const operations: PlanOperation[] = [];
  let projected = days;
  const append = (operation: PlanOperation) => {
    operations.push(operation);
    projected = applyEvent({ days: projected, ideas: [] }, operation).days;
  };
  for (const [index, target] of targets.entries()) {
    const position = String((index + 1) * POSITION_SCALE);
    if (!days.some((day) => day.id === target.id)) {
      append({ type: "day.created", payload: { day: { ...target, position, activities: [] } } });
    } else {
      append({ type: "day.reordered", payload: { dayId: target.id, position } });
    }
  }
  // formatDay uses YYYY-MM-DD IDs, whose lexical order matches calendar order.
  for (const [index, day] of days.entries()) {
    const target =
      days.length === dates.length
        ? targets[index]
        : (targets.find((candidate) => candidate.id === day.id) ??
          (day.id < targets[0].id ? targets[0] : targets[targets.length - 1]));
    if (target.id === day.id) continue;
    const beforeActivityId =
      day.id < targets[0].id
        ? days.find((candidate) => candidate.id === target.id)?.activities[0]?.id
        : undefined;
    for (const activity of day.activities) {
      for (const operation of moveActivityOperation(projected, activity.id, {
        toDayId: target.id,
        beforeActivityId,
      })) {
        append(operation);
      }
      // A shift moves the whole stay. A resize keeps the check-out date.
      if (isStay(activity) && days.length !== dates.length) {
        const nights = nightsBetween(target.id, addNights(day.id, activity.nights));
        append({ type: "activity.updated", payload: { activityId: activity.id, patch: { nights } } });
      }
    }
    // A collaborator can add an activity between this edit and its replay.
    if (!targetIds.has(day.id))
      append({ type: "day.removed", payload: { dayId: day.id, moveRemainingTo: target.id } });
  }
  return operations;
}
