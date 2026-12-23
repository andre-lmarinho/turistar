import { addDays, eachDayOfInterval, parseISO, startOfToday } from "date-fns";

import { buildInitialDays } from "@/features/activity/lib/dayOperations";
import type { DayPlan } from "@/features/activity/types";

/** Builds the empty days of a trip. A trip without a usable range gets three days from today. */
export function buildDaysFromRange(startDate: string | null, endDate: string | null): DayPlan[] {
  const start = parseISO(startDate ?? "");
  const end = parseISO(endDate ?? "");
  if (start <= end) return buildInitialDays(eachDayOfInterval({ start, end }));

  const today = startOfToday();
  return buildInitialDays(eachDayOfInterval({ start: today, end: addDays(today, 2) }));
}
