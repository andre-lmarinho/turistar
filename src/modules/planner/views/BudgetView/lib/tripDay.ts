import type { useFormatter } from "next-intl";

/** Formats a trip day (YYYY-MM-DD) without moving it across time zones. */
export function formatTripDay(format: Pick<ReturnType<typeof useFormatter>, "dateTime">, day: string) {
  return format.dateTime(new Date(day), {
    weekday: "short",
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
}
