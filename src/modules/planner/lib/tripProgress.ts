import { timeToMinutes } from "@/features/activity/lib/schedule";
import type { Activity, DayPlan } from "@/features/activity/types";

export type TripProgress = {
  past: ReadonlySet<string>;
  /** The activity to go to now. Only an activity of today with a start time can be next. */
  next: Activity | null;
};

export const NO_PROGRESS: TripProgress = { past: new Set(), next: null };

/** Someone who is late still needs the way there. */
const LATE_MINUTES = 15;

/** What is over and what comes next at a local time (YYYY-MM-DDTHH:mm). Empty before and after the trip. */
export function tripProgress(days: DayPlan[], now: string | null): TripProgress {
  const [todayId, time] = now?.split("T") ?? [];
  const today = days.find((day) => day.id === todayId);
  const minute = timeToMinutes(time ?? "");
  if (!today || minute === null) return NO_PROGRESS;

  const scheduled = today.activities
    .flatMap((activity) => {
      const start = timeToMinutes(activity.startTime ?? "");
      return start === null ? [] : [{ activity, start }];
    })
    .sort((a, b) => a.start - b.start);
  const lastStart = scheduled.findLast(({ start }) => start <= minute)?.start ?? 0;
  // Without a duration, an activity is over when a later one starts.
  const isOver = ({ activity, start }: { activity: Activity; start: number }) =>
    activity.duration ? start + activity.duration * 60 <= minute : start < lastStart;
  const open = scheduled.filter((item) => !isOver(item));

  return {
    past: new Set([
      ...days.filter((day) => day.id < today.id).flatMap((day) => day.activities.map(({ id }) => id)),
      ...scheduled.filter(isOver).map(({ activity }) => activity.id),
    ]),
    next: open.find(({ start }) => start + LATE_MINUTES > minute)?.activity ?? null,
  };
}
