export type Coordinates = { latitude: number; longitude: number };

/** The point of a place, or null when it is not on the map. */
export function coordinatesOf({
  latitude,
  longitude,
}: {
  latitude?: number | null;
  longitude?: number | null;
}): Coordinates | null {
  return latitude == null || longitude == null ? null : { latitude, longitude };
}

/** Close enough for the distances in one destination. */
export function metersBetween(a: Coordinates, b: Coordinates): number {
  const metersPerDegree = 111_000;
  const north = (a.latitude - b.latitude) * metersPerDegree;
  const east = (a.longitude - b.longitude) * metersPerDegree * Math.cos((a.latitude * Math.PI) / 180);
  return Math.hypot(north, east);
}
