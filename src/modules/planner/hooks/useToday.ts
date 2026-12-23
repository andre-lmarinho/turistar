"use client";

import { formatDay } from "@/features/activity/lib/dayOperations";
import { useBrowserValue } from "@/ui/utils/useBrowserValue";

const readToday = () => formatDay(new Date()).id;

/** Today as a trip day ID in the traveler's time zone. */
export function useToday(): string | null {
  return useBrowserValue(readToday);
}
