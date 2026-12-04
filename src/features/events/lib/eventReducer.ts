import { midpoint, normalizePositions, parsePosition } from "@/features/activity/lib/gapOrdering";
import type { Activity, DayPlan } from "@/features/activity/types";
import type { Snapshot } from "@/features/snapshots/types";
import type { EventRecord, EventState, PlanOperation } from "../types";
import { sanitizeActivity } from "./activityState";

/** Fills missing positions and returns an owned deep copy; transitions below may mutate it. */
export function normalizeDays(days: DayPlan[]): DayPlan[] {
  return normalizePositions(days).map((day) => ({
    ...day,
    activities: normalizePositions(day.activities).map((activity) => ({ ...activity })),
  }));
}

function toPositionNumber(position?: string): number {
  if (!position) return Number.MAX_SAFE_INTEGER;
  return parsePosition(position) ?? Number.MAX_SAFE_INTEGER;
}

function ensureDay(days: DayPlan[], dayId: string, label: string): { days: DayPlan[]; day: DayPlan } {
  const index = days.findIndex((d) => d.id === dayId);
  if (index >= 0) {
    return { days, day: days[index] };
  }

  const next = [...days, { id: dayId, label, activities: [], position: undefined }];
  return { days: next, day: next[next.length - 1] };
}

export function applyEvent(days: DayPlan[], event: PlanOperation): DayPlan[] {
  // Also clones days and activities: the transitions below mutate only this owned copy.
  days = normalizeDays(days);
  switch (event.type) {
    case "activity.created": {
      const { dayId, activity, position } = event.payload;
      const { days: ensuredDays, day } = ensureDay(days, dayId, activity.title);
      const sanitized = sanitizeActivity(activity);
      sanitized.position = position;
      const exists = day.activities.find((a) => a.id === sanitized.id);
      if (exists) {
        return ensuredDays;
      }
      const targetPosition = toPositionNumber(position);
      const insertIdx = day.activities.findIndex((a) => toPositionNumber(a.position) > targetPosition);
      if (insertIdx === -1) day.activities.push(sanitized);
      else day.activities.splice(insertIdx, 0, sanitized);
      return ensuredDays;
    }
    case "activity.updated": {
      const { activityId, patch } = event.payload;
      const nextDays = days;
      for (const day of nextDays) {
        const activity = day.activities.find((a) => a.id === activityId);
        if (!activity) continue;
        const updated: Activity = {
          ...activity,
          ...patch,
          latitude: patch.latitude === null ? undefined : (patch.latitude ?? activity.latitude),
          longitude: patch.longitude === null ? undefined : (patch.longitude ?? activity.longitude),
        };
        updated.title = sanitizeActivity(updated, { fallbackTitle: activity.title }).title;
        Object.assign(activity, updated);
        return nextDays;
      }
      return nextDays;
    }
    case "activity.deleted": {
      const { activityId } = event.payload;
      return days.map((day) => ({
        ...day,
        activities: day.activities.filter((a) => a.id !== activityId),
      }));
    }
    case "activity.moved": {
      const { activityId, toDayId, position } = event.payload;
      const next = days;
      // A concurrent move can make the recorded source stale. Server order wins.
      const fromDay = next.find((day) => day.activities.some((activity) => activity.id === activityId));
      const toDay = next.find((d) => d.id === toDayId);
      if (!fromDay || !toDay) return next;
      const activityIndex = fromDay.activities.findIndex((a) => a.id === activityId);
      if (activityIndex === -1) return next;
      const [activity] = fromDay.activities.splice(activityIndex, 1);
      activity.position = position;
      const targetPosition = toPositionNumber(position);
      const insertIdx = toDay.activities.findIndex((a) => toPositionNumber(a.position) > targetPosition);
      if (insertIdx === -1) toDay.activities.push(activity);
      else toDay.activities.splice(insertIdx, 0, activity);
      return next;
    }
    case "day.created": {
      const { day } = event.payload;
      if (days.some((existing) => existing.id === day.id)) return days;
      const next = days;
      const targetPosition = toPositionNumber(day.position);
      const insertIdx = next.findIndex((d) => toPositionNumber(d.position) > targetPosition);
      const sanitizedDay: DayPlan = {
        id: day.id,
        label: day.label,
        activities: day.activities.map((activity) => sanitizeActivity(activity)),
        position: day.position,
      };
      if (insertIdx === -1) next.push(sanitizedDay);
      else next.splice(insertIdx, 0, sanitizedDay);
      return next;
    }
    case "day.updated": {
      const { dayId, patch } = event.payload;
      return days.map((day) =>
        day.id === dayId
          ? {
              ...day,
              ...patch,
            }
          : day
      );
    }
    case "day.removed": {
      const { dayId, moveRemainingTo } = event.payload;
      if (moveRemainingTo) {
        const target = days.find((day) => day.id === moveRemainingTo);
        if (!target || target.id === dayId) return days;
        for (const activity of days.find((day) => day.id === dayId)?.activities ?? []) {
          target.activities.push({ ...activity, position: midpoint(target.activities.at(-1)?.position) });
        }
      }
      return days.filter((day) => day.id !== dayId);
    }
    case "day.reordered": {
      const { dayId, position } = event.payload;
      const next = days;
      const target = next.find((d) => d.id === dayId);
      if (!target) return next;
      target.position = position;
      next.sort((a, b) => {
        const posA = toPositionNumber(a.position);
        const posB = toPositionNumber(b.position);
        if (posA === posB) return a.id.localeCompare(b.id);
        return posA - posB;
      });
      return next;
    }
    default:
      return days;
  }
}

export function reduceEvents(snapshot: Snapshot, events: EventRecord[]): EventState {
  let state: EventState = {
    version: snapshot.version,
    days: normalizeDays(snapshot.days),
  };

  for (const event of events) {
    if (event.version <= state.version) continue;
    state = {
      version: event.version,
      days: applyEvent(state.days, event),
    };
  }
  return state;
}
