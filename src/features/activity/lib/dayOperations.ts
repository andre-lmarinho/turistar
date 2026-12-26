import { format, formatISO } from "date-fns";

import { type ActivityGroup, type DayPlan, IDEAS_ID, type Itinerary } from "../types";

export function formatDay(date: Date): Pick<DayPlan, "id" | "label"> {
  return {
    id: formatISO(date, { representation: "date" }),
    label: format(date, "EEE, dd MMM"),
  };
}

export function buildInitialDays(tripDates: Date[]): DayPlan[] {
  return tripDates.map((date) => ({
    ...formatDay(date),
    activities: [],
  }));
}

export function activityGroups({ days, ideas }: Itinerary): ActivityGroup[] {
  return [{ id: IDEAS_ID, activities: ideas }, ...days];
}
