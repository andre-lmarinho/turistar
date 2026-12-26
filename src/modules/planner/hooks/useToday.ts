"use client";

import { format } from "date-fns";

import { formatDay } from "@/features/activity/lib/dayOperations";
import { useBrowserValue } from "@/ui/utils/useBrowserValue";

const readToday = () => formatDay(new Date()).id;
const readNow = () => format(new Date(), "yyyy-MM-dd'T'HH:mm");

// Reads more often than the minute changes, because a phone stops the timer while it is locked.
const watchClock = (onChange: () => void) => {
  const timer = setInterval(onChange, 10_000);
  return () => clearInterval(timer);
};

/** Today as a trip day ID in the traveler's time zone. */
export function useToday(): string | null {
  return useBrowserValue(readToday, watchClock);
}

/** The current minute in the traveler's time zone, as YYYY-MM-DDTHH:mm. */
export function useNow(): string | null {
  return useBrowserValue(readNow, watchClock);
}
