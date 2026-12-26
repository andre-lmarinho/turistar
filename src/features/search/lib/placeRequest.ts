import "server-only";

import { getLocale } from "next-intl/server";

import type { Coordinates } from "../types";

/** The language of the visitor without its region, as the place sources expect it. */
export async function readLanguage(): Promise<string> {
  return (await getLocale()).split("-")[0];
}

/** The point in `lat` and `lon`. */
export function readCoordinates(params: URLSearchParams): Coordinates | undefined {
  const read = (key: string) => {
    const value = params.get(key)?.trim();
    return value ? Number(value) : Number.NaN;
  };
  const latitude = read("lat");
  const longitude = read("lon");
  return Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : undefined;
}
