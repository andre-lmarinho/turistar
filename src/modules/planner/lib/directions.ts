import type { Activity } from "@/features/activity/types";

/** Opens the maps app on a phone that has it, and the website anywhere else. Null without a place. */
export function directionsUrl({ latitude, longitude, address }: Activity): string | null {
  const destination = latitude != null && longitude != null ? `${latitude},${longitude}` : address;
  if (!destination) return null;
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination })}`;
}
