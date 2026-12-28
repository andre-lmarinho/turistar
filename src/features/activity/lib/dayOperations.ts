import { formatISO } from "date-fns";

import { type ActivityGroup, IDEAS_ID, type Itinerary } from "../types";

export function toDayId(date: Date): string {
  return formatISO(date, { representation: "date" });
}

export function activityGroups({ days, ideas }: Itinerary): ActivityGroup[] {
  return [{ id: IDEAS_ID, activities: ideas }, ...days];
}
