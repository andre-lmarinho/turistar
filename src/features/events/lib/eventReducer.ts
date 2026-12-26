import { midpoint, normalizePositions, parsePosition } from "@/features/activity/lib/gapOrdering";
import {
  type Activity,
  type ActivityGroup,
  type DayPlan,
  IDEAS_ID,
  type Itinerary,
} from "@/features/activity/types";
import type { PlanOperation } from "../types";

/** Fills missing positions and returns an owned deep copy; transitions below may mutate it. */
export function normalizeItinerary({ days, ideas }: Itinerary) {
  return {
    days: normalizePositions(days).map((day) => ({ ...day, activities: normalizePositions(day.activities) })),
    ideas: normalizePositions(ideas),
  };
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

function findActivity(groups: ActivityGroup[], activityId: string) {
  for (const group of groups) {
    const activity = group.activities.find((candidate) => candidate.id === activityId);
    if (activity) return { group, activity };
  }
  return null;
}

export function applyEvent(current: Itinerary, { type, payload }: PlanOperation): Itinerary {
  const { days, ideas }: Itinerary = normalizeItinerary(current);
  const ideaGroup: ActivityGroup = { id: IDEAS_ID, activities: ideas };
  const groups = [ideaGroup, ...days];
  switch (type) {
    case "activity.created": {
      const { dayId, activity, position } = payload;
      let group = groups.find((candidate) => candidate.id === dayId);
      if (!group) {
        // A collaborator can remove the day before this event arrives.
        const day: DayPlan = { id: dayId, label: activity.title, activities: [] };
        days.push(day);
        group = day;
      }
      if (!group.activities.some((existing) => existing.id === activity.id)) {
        insertByPosition(group.activities, { ...trimTitle(activity), position });
      }
      return { days, ideas };
    }
    case "activity.updated": {
      const { activityId, patch } = payload;
      const activity = findActivity(groups, activityId)?.activity;
      if (!activity) return { days, ideas };
      const { latitude = activity.latitude, longitude = activity.longitude, title, votes, ...rest } = patch;
      Object.assign(activity, rest, {
        title: title?.trim() || activity.title,
        latitude: latitude ?? undefined,
        longitude: longitude ?? undefined,
        votes: votes ? { ...activity.votes, ...votes } : activity.votes,
      });
      return { days, ideas };
    }
    case "activity.deleted": {
      const without = (activities: Activity[]) => activities.filter(({ id }) => id !== payload.activityId);
      return {
        days: days.map((day) => ({ ...day, activities: without(day.activities) })),
        ideas: without(ideas),
      };
    }
    case "activity.moved": {
      const { activityId, toDayId, position } = payload;
      // A concurrent move can make the recorded source stale. Server order wins.
      const source = findActivity(groups, activityId);
      const target = groups.find((group) => group.id === toDayId);
      if (!source || !target) return { days, ideas };
      source.group.activities = source.group.activities.filter((activity) => activity !== source.activity);
      insertByPosition(target.activities, { ...source.activity, position });
      return { days, ideas: ideaGroup.activities };
    }
    case "day.created": {
      const { day } = payload;
      if (!days.some((existing) => existing.id === day.id)) {
        insertByPosition(days, { ...day, activities: day.activities.map(trimTitle) });
      }
      return { days, ideas };
    }
    case "day.updated": {
      return {
        days: days.map((day) => (day.id === payload.dayId ? { ...day, ...payload.patch } : day)),
        ideas,
      };
    }
    case "day.removed": {
      const { dayId, moveRemainingTo } = payload;
      if (moveRemainingTo) {
        const target = days.find((day) => day.id === moveRemainingTo);
        if (!target || target.id === dayId) return { days, ideas };
        for (const activity of days.find((day) => day.id === dayId)?.activities ?? []) {
          target.activities.push({ ...activity, position: midpoint(target.activities.at(-1)?.position) });
        }
      }
      return { days: days.filter((day) => day.id !== dayId), ideas };
    }
    case "day.reordered": {
      const { dayId, position } = payload;
      if (!days.some((day) => day.id === dayId)) return { days, ideas };
      return {
        days: days
          .map((day) => (day.id === dayId ? { ...day, position } : day))
          .sort((a, b) => comparePositions(a, b) || a.id.localeCompare(b.id)),
        ideas,
      };
    }
  }
}

export function reduceEvents(itinerary: Itinerary, events: PlanOperation[]): Itinerary {
  return events.reduce(applyEvent, normalizeItinerary(itinerary));
}
