import type { DateTimeFormatOptions, useFormatter } from "next-intl";

/** Formats a trip day (YYYY-MM-DD) without moving it across time zones. */
export function formatTripDay(
  format: Pick<ReturnType<typeof useFormatter>, "dateTime">,
  day: string,
  options: DateTimeFormatOptions = { weekday: "short", day: "2-digit", month: "short" }
): string {
  return format.dateTime(new Date(day), { ...options, timeZone: "UTC" });
}

/** Formats the first and the last day, and writes what they share only once. */
export function formatTripDays(
  format: Pick<ReturnType<typeof useFormatter>, "dateTimeRange">,
  first: string,
  last: string
): string {
  return format.dateTimeRange(new Date(first), new Date(last), {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
