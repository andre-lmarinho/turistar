import type { Activity, DayPlan } from "@/features/activity/types";
import type { ActivityMove } from "@/features/events/lib/planOperations";
import { metersBetween } from "@/features/search/lib/placeRanking";

/** An activity without a duration takes this long. */
const USUAL_HOURS = 2;
/** What people have energy for in one day. */
const FULL_DAY_HOURS = 8;
/** On a long trip, a day gets this much before the next free day starts, so close places stay together. */
const HALF_DAY_HOURS = 4;
/** About 15 minutes on foot. Places farther apart than this start different days. */
const WALK_METERS = 1_200;
/** An idea without a time goes before what starts later, such as dinner. Today is over after it. */
const AFTERNOON_END = "17:59";

type Day = { id: string; hours: number; activities: Activity[] };

/** An activity longer than a full day still fits in an empty one. */
const hoursOf = ({ duration }: Activity) => Math.min(duration || USUAL_HOURS, FULL_DAY_HOURS);
const totalHours = (activities: Activity[]) =>
  activities.reduce((total, activity) => total + hoursOf(activity), 0);
const hasRoom = (day: Day, idea: Activity) => day.hours + hoursOf(idea) <= FULL_DAY_HOURS;

function coordinatesOf({ latitude, longitude }: Activity) {
  return latitude === undefined || longitude === undefined ? null : { latitude, longitude };
}
const isSettled = (day: Day) => day.activities.some(coordinatesOf);

/** A free day beats a day that is too far to walk. An idea without a place is as good on any day. */
function distanceTo(day: Day, idea: Activity): number {
  const place = coordinatesOf(idea);
  if (!place) return 0;
  const others = day.activities.flatMap((activity) => coordinatesOf(activity) ?? []);
  return others.length ? Math.min(...others.map((other) => metersBetween(place, other))) : WALK_METERS;
}

/** The first of the items with the lowest score. */
function lowest<T>(items: T[], score: (item: T) => number): T | undefined {
  const scores = items.map(score);
  return items[scores.indexOf(Math.min(...scores))];
}

/**
 * Gives a day to the ideas, and keeps close places on the same day. Only fills free time: activities that
 * have a day do not move, and ideas that do not fit stay behind. The ideas come with the most wanted first.
 * `now` is a local time (YYYY-MM-DDTHH:mm).
 */
export function planIdeas(days: DayPlan[], ideas: Activity[], now: string | null): ActivityMove[] {
  const open: Day[] = days
    .filter(({ id }) => `${id}T${AFTERNOON_END}` >= (now ?? ""))
    .map(({ id, activities }) => ({ id, hours: totalHours(activities), activities: [...activities] }));
  const waiting = new Set(ideas);
  const moves: ActivityMove[] = [];

  const place = (idea: Activity, day: Day) => {
    const time = idea.startTime || AFTERNOON_END;
    const next = day.activities.findIndex(({ startTime }) => startTime && startTime > time);
    const index = next < 0 ? day.activities.length : next;
    moves.push({ activityId: idea.id, toDayId: day.id, beforeActivityId: day.activities[index]?.id });
    day.activities.splice(index, 0, idea);
    day.hours += hoursOf(idea);
    waiting.delete(idea);
  };
  /** On the closest day with room. The emptiest one wins a tie. */
  const placeAlone = (idea: Activity) => {
    const withRoom = open.filter((day) => hasRoom(day, idea)).sort((a, b) => a.hours - b.hours);
    const day = lowest(withRoom, (candidate) => distanceTo(candidate, idea));
    if (day) place(idea, day);
  };

  // The least wanted ideas only get what the others leave free.
  let freeHours = open.reduce((total, { hours }) => total + Math.max(0, FULL_DAY_HOURS - hours), 0);
  const wanted = ideas.filter((idea) => {
    const fits = hoursOf(idea) <= freeHours;
    if (fits) freeHours -= hoursOf(idea);
    return fits;
  });

  // Short ideas would leave no day with room for a long one.
  for (const idea of wanted) if (hoursOf(idea) > HALF_DAY_HOURS) placeAlone(idea);

  // A day with a place already has its area, so it chooses before the free days.
  const ordered = [...open.filter(isSettled), ...open.filter((day) => !isSettled(day))];
  for (const [index, day] of ordered.entries()) {
    const rest = ordered.slice(index);
    const left = wanted.filter((idea) => waiting.has(idea));
    const hours = rest.reduce((total, other) => total + other.hours, totalHours(left));
    const share = Math.max(HALF_DAY_HOURS, hours / rest.length);
    while (day.hours < share) {
      const near = left.filter(
        (idea) =>
          waiting.has(idea) &&
          coordinatesOf(idea) &&
          hasRoom(day, idea) &&
          distanceTo(day, idea) <= WALK_METERS
      );
      const idea = lowest(near, (candidate) => distanceTo(day, candidate));
      if (!idea) break;
      place(idea, day);
    }
  }

  for (const idea of [...waiting]) placeAlone(idea);
  return moves;
}
