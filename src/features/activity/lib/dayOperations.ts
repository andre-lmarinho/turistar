import { formatISO } from "date-fns";

import { type ActivityGroup, IDEAS_ID, type Itinerary } from "../types";

export function toDayId(date: Date): string {
  return formatISO(date, { representation: "date" });
}

/** Today on the clock of this device. On the server, which runs in UTC, it can be another day. */
export const todayId = () => toDayId(new Date());

export function activityGroups({ days, ideas }: Itinerary): ActivityGroup[] {
  return [{ id: IDEAS_ID, activities: ideas }, ...days];
}
