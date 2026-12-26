import type { Activity } from "@/features/activity/types";

/** Shows a place in the maps app, with its photos and reviews. */
export function placeUrl(name: string, destination: string): string {
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `${name}, ${destination}` })}`;
}

/** Opens the maps app on a phone that has it, and the website anywhere else. Null without a place. */
export function directionsUrl({ latitude, longitude, address }: Activity): string | null {
  const destination = latitude != null && longitude != null ? `${latitude},${longitude}` : address;
  if (!destination) return null;
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination })}`;
}
