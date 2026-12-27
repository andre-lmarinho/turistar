import { coordinatesOf } from "@/lib/coordinates";

import type { AutocompletePlace, PlaceDetails } from "../types";
import { fetchPlaces } from "./placesApi";

/** What an activity takes from a place. */
export function placeValues(place: AutocompletePlace) {
  const name = place.name.trim();
  const comma = name.indexOf(",");
  const title = comma > 0 && comma < name.length / 2 ? name.slice(0, comma).trim() : name;
  return {
    title,
    address: place.formatted || place.name,
    description: place.description,
    latitude: place.latitude,
    longitude: place.longitude,
    imageUrl: place.imageUrl,
  };
}

export type PlaceValues = ReturnType<typeof placeValues>;

/** The values of a place with its address and photo. A failed lookup gives what the place already has. */
export async function loadPlaceValues(place: AutocompletePlace, signal?: AbortSignal): Promise<PlaceValues> {
  const known = placeValues(place);
  const query = place.placeId ? { placeId: place.placeId } : { near: coordinatesOf(place) };
  try {
    const details = await fetchPlaces<PlaceDetails>("details", query, signal);
    return {
      ...known,
      address: details.address || known.address,
      description: details.description || known.description,
      imageUrl: known.imageUrl ?? details.imageUrl,
    };
  } catch (error) {
    if (!signal?.aborted) console.warn("Place details lookup failed", query, error);
    return known;
  }
}
