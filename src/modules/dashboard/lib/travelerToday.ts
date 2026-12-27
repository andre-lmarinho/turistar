/** The day ID where the traveler is, because the server may already be on the next day. */
export function travelerToday(timeZone?: string): string {
  // Canadian English writes a date as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
}
