import "server-only";

import { isE2E } from "@/supabase/e2e";

import type { AutocompletePlace } from "../types";

interface Place {
  place_id?: string | number;
  name?: string;
  formatted?: string;
  lat: number;
  lon: number;
  country?: string;
  country_code?: string;
  result_type?: string;
  category?: string;
  description?: string;
  wiki_and_media?: { wikidata?: string };
}

async function request(path: string, params: URLSearchParams) {
  const key = process.env.GEOAPIFY_KEY;
  if (!key) throw new Error(`Geoapify ${path}: missing GEOAPIFY_KEY`);
  params.set("apiKey", key);
  const response = await fetch(`https://api.geoapify.com/${path}?${params}`, {
    cache: "force-cache",
    next: { revalidate: 86400 },
  });
  if (!response.ok) throw new Error(`Geoapify ${path}: HTTP ${response.status}`);
  const body: { results?: Place[]; features?: { properties: Place }[] } = await response.json();
  return body.results ?? body.features?.map((f) => f.properties) ?? [];
}

type Coordinates = { latitude: number; longitude: number };

async function geocode(
  kind: "autocomplete" | "search",
  text: string,
  limit: number,
  near: Coordinates | undefined
): Promise<Place[]> {
  if (isE2E) return [];
  const params = new URLSearchParams({ text, format: "json", limit: String(limit) });
  if (near) params.set("bias", `proximity:${near.longitude},${near.latitude}`);
  const places = await request(`v1/geocode/${kind}`, params);
  return places.filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lon));
}

function toAutocompletePlace(place: Place, name: string): AutocompletePlace {
  return {
    name,
    formatted: place.formatted,
    latitude: place.lat,
    longitude: place.lon,
    placeId: place.place_id == null ? undefined : String(place.place_id),
    country: place.country_code ?? place.country,
    category: place.category,
    description: place.description,
  };
}

const DESTINATION_TYPES = ["city", "state", "country"];

/** Suggests trip destinations, with cities before states and countries. */
export async function searchDestinations(text: string, near?: Coordinates): Promise<AutocompletePlace[]> {
  const rank = (place: Place) => DESTINATION_TYPES.indexOf(place.result_type ?? "");
  return (await geocode("autocomplete", text, 5, near))
    .filter((place) => rank(place) >= 0)
    .sort((a, b) => rank(a) - rank(b))
    .map((place) => toAutocompletePlace(place, place.formatted ?? place.name ?? text));
}

/** Suggests any kind of place, such as a museum or an address. */
export async function searchPlaces(text: string, near?: Coordinates): Promise<AutocompletePlace[]> {
  return (await geocode("search", text, 6, near)).map((place) =>
    toAutocompletePlace(place, place.name ?? place.formatted ?? text)
  );
}

export async function fetchGeoapifyPlaceDetails(placeId: string) {
  const [place] = await request("v2/place-details", new URLSearchParams({ id: placeId, format: "json" }));
  if (!place) throw new Error(`Geoapify place-details: no place for ${placeId}`);
  return {
    formatted: place.formatted,
    description: place.description,
    wikidataId: place.wiki_and_media?.wikidata,
  };
}
