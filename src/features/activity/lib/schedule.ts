import type { Activity } from "../types";

export function timeToMinutes(time: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function timeFromMinutes(minutes: number): string {
  const normalized = minutes % 1440;
  const hours = Math.floor(normalized / 60);
  const remainder = normalized % 60;
  return `${String(hours).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

export function getActivityEndTime(startTime: string, duration: string): string {
  const startMinutes = timeToMinutes(startTime);
  const durationHours = Number(duration);
  if (startMinutes === null || duration === "" || !Number.isFinite(durationHours) || durationHours < 0) {
    return "";
  }
  return timeFromMinutes(startMinutes + Math.round(durationHours * 60));
}

export function getActivityDuration(startTime: string, endTime: string): string {
  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);
  if (startMinutes === null || endMinutes === null) return "";
  const durationMinutes = (endMinutes - startMinutes + 1440) % 1440;
  return String(durationMinutes / 60);
}

/** The first activity that starts after a time. One without a time has no say. */
export const firstAfter = (activities: Activity[], time: string) =>
  activities.find(({ startTime }) => startTime && startTime > time);

/** Whether everything before an activity starts earlier than a time, and everything after it later. */
export function isInOrder(activities: Activity[], activityId: string, time: string): boolean {
  const index = activities.findIndex(({ id }) => id === activityId);
  return (
    !firstAfter(activities.slice(0, index), time) &&
    activities.slice(index + 1).every(({ startTime }) => !startTime || startTime >= time)
  );
}
