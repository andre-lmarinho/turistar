import { differenceInCalendarDays, eachDayOfInterval, getDay, isValid } from "date-fns";

export type TripNameSuggestion = { type: "weekend" } | { type: "duration"; days: number };

export function tripNameSuggestion(from: Date, to: Date): TripNameSuggestion | null {
  if (!isValid(from) || !isValid(to) || from > to) return null;

  const days = differenceInCalendarDays(to, from) + 1;
  if (days >= 2 && days <= 3) {
    const daysInRange = eachDayOfInterval({ start: from, end: to }).map((date) => getDay(date));
    if (daysInRange.includes(0) && daysInRange.includes(6)) return { type: "weekend" };
  }

  return { type: "duration", days };
}
