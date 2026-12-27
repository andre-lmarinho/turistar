import type { Activity } from "@/features/activity/types";
import { coordinatesOf } from "@/lib/coordinates";

/** Shows a place in the maps app, with its photos and reviews. */
export function placeUrl(name: string, destination: string): string {
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `${name}, ${destination}` })}`;
}

/** Opens the maps app on a phone that has it, and the website anywhere else. Null without a place. */
export function directionsUrl(activity: Activity): string | null {
  const point = coordinatesOf(activity);
  const destination = point ? `${point.latitude},${point.longitude}` : activity.address;
  if (!destination) return null;
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination })}`;
}
