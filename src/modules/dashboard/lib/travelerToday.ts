import { parseISO } from "date-fns";

/** The date where the traveler is, because the server may already be on the next day. */
export function travelerToday(timeZone?: string): Date {
  return parseISO(new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date()));
}
