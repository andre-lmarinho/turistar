import { addDays, differenceInCalendarDays, formatISO, parseISO } from "date-fns";

import type { Activity, DayPlan } from "../types";
import { activityKind } from "./activityKind";

/** Where people sleep. `checkIn` and `checkOut` are days (YYYY-MM-DD), and `checkOut` can be after the trip. */
export type Stay = { activity: Activity; checkIn: string; checkOut: string };

export const isStay = (activity: Activity): activity is Activity & { nights: number } =>
  activityKind(activity) === "stay";

export function addNights(checkIn: string, nights: number): string {
  return formatISO(addDays(parseISO(checkIn), nights), { representation: "date" });
}

/** A stay has at least one night. */
export function nightsBetween(checkIn: string, checkOut: string): number {
  return Math.max(1, differenceInCalendarDays(parseISO(checkOut), parseISO(checkIn)));
}

/** Takes the stays out of the days, because they cover several days and have no place in the order of one. */
export function splitStays(days: DayPlan[]): { days: DayPlan[]; stays: Stay[] } {
  return {
    days: days.map((day) => ({ ...day, activities: day.activities.filter((item) => !isStay(item)) })),
    stays: days.flatMap(({ id, activities }) =>
      activities
        .filter(isStay)
        .map((activity) => ({ activity, checkIn: id, checkOut: addNights(id, activity.nights) }))
    ),
  };
}

/** The stays of a day, with the ones that people leave on it. The first check-in comes first. */
export const staysOn = (stays: Stay[], dayId: string) =>
  stays.filter(({ checkIn, checkOut }) => checkIn <= dayId && dayId <= checkOut);

/** The dates of the next stay to add: from the first night without a bed to the end of the trip. */
export function nextStay(days: DayPlan[]): { checkIn: string; nights: number } | null {
  const first = days[0];
  const last = days.at(-1);
  if (!first || !last) return null;
  const { stays } = splitStays(days);
  const free = days.find(
    ({ id }) => id < last.id && staysOn(stays, id).every(({ checkOut }) => checkOut === id)
  );
  const checkIn = (free ?? first).id;
  return { checkIn, nights: nightsBetween(checkIn, last.id) };
}
