import { midpoint, normalizePositions, parsePosition } from "@/features/activity/lib/gapOrdering";
import type { Activity, DayPlan } from "@/features/activity/types";
import type { PlanOperation } from "../types";

/** Fills missing positions and returns an owned deep copy; transitions below may mutate it. */
export function normalizeDays(days: DayPlan[]) {
  return normalizePositions(days).map((day) => ({ ...day, activities: normalizePositions(day.activities) }));
}

function comparePositions(a: { position?: string }, b: { position?: string }): number {
  const left = parsePosition(a.position) ?? Number.MAX_SAFE_INTEGER;
  const right = parsePosition(b.position) ?? Number.MAX_SAFE_INTEGER;
  return left - right;
}

/** Items with equal positions keep their arrival order. */
function insertByPosition<T extends { position?: string }>(items: T[], item: T): void {
  const index = items.findIndex((existing) => comparePositions(existing, item) > 0);
  items.splice(index < 0 ? items.length : index, 0, item);
}

function trimTitle(activity: Activity): Activity {
  return { ...activity, title: activity.title.trim() || "Untitled activity" };
}

function findActivity(days: DayPlan[], activityId: string) {
  for (const day of days) {
    const activity = day.activities.find((candidate) => candidate.id === activityId);
    if (activity) return { day, activity };
  }
  return null;
}

export function applyEvent(current: DayPlan[], { type, payload }: PlanOperation): DayPlan[] {
  const days: DayPlan[] = normalizeDays(current);
  switch (type) {
    case "activity.created": {
      const { dayId, activity, position } = payload;
      let day = days.find((candidate) => candidate.id === dayId);
      if (!day) {
        // A collaborator can remove the day before this event arrives.
        day = { id: dayId, label: activity.title, activities: [] };
        days.push(day);
      }
      if (!day.activities.some((existing) => existing.id === activity.id)) {
        insertByPosition(day.activities, { ...trimTitle(activity), position });
      }
      return days;
    }
    case "activity.updated": {
      const { activityId, patch } = payload;
      const activity = findActivity(days, activityId)?.activity;
      if (!activity) return days;
      const { latitude = activity.latitude, longitude = activity.longitude, title, ...rest } = patch;
      Object.assign(activity, rest, {
        title: title?.trim() || activity.title,
        latitude: latitude ?? undefined,
        longitude: longitude ?? undefined,
      });
      return days;
    }
    case "activity.deleted": {
      return days.map((day) => ({
        ...day,
        activities: day.activities.filter((activity) => activity.id !== payload.activityId),
      }));
    }
    case "activity.moved": {
      const { activityId, toDayId, position } = payload;
      // A concurrent move can make the recorded source stale. Server order wins.
      const source = findActivity(days, activityId);
      const target = days.find((day) => day.id === toDayId);
      if (!source || !target) return days;
      source.day.activities = source.day.activities.filter((activity) => activity !== source.activity);
      insertByPosition(target.activities, { ...source.activity, position });
      return days;
    }
    case "day.created": {
      const { day } = payload;
      if (!days.some((existing) => existing.id === day.id)) {
        insertByPosition(days, { ...day, activities: day.activities.map(trimTitle) });
      }
      return days;
    }
    case "day.updated": {
      return days.map((day) => (day.id === payload.dayId ? { ...day, ...payload.patch } : day));
    }
    case "day.removed": {
      const { dayId, moveRemainingTo } = payload;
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
      const { dayId, position } = payload;
      if (!days.some((day) => day.id === dayId)) return days;
      return days
        .map((day) => (day.id === dayId ? { ...day, position } : day))
        .sort((a, b) => comparePositions(a, b) || a.id.localeCompare(b.id));
    }
  }
}

export function reduceEvents(days: DayPlan[], events: PlanOperation[]): DayPlan[] {
  return events.reduce(applyEvent, normalizeDays(days));
}
