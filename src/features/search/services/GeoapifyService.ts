import "server-only";

import type { Coordinates } from "@/lib/coordinates";

import { kindOfCategory } from "../lib/placeKinds";
import { type AutocompletePlace, REGION_RADIUS_KM } from "../types";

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
  categories?: string[];
  address_line1?: string;
  address_line2?: string;
  quarter?: string;
  district?: string;
  suburb?: string;
  city?: string;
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

const around = ({ latitude, longitude }: Coordinates, radiusKm = REGION_RADIUS_KM) => ({
  filter: `circle:${longitude},${latitude},${radiusKm * 1000}`,
  bias: `proximity:${longitude},${latitude}`,
});

async function geocode(
  kind: "autocomplete" | "search",
  text: string,
  options: Record<string, string>
): Promise<Place[]> {
  const params = new URLSearchParams({ text, format: "json", ...options });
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
    description: place.description,
  };
}

const DESTINATION_TYPES = ["city", "state", "country"];

/** Suggests trip destinations, with cities before states and countries. */
export async function searchDestinations(text: string): Promise<AutocompletePlace[]> {
  const rank = (place: Place) => DESTINATION_TYPES.indexOf(place.result_type ?? "");
  return (await geocode("autocomplete", text, { limit: "5" }))
    .filter((place) => rank(place) >= 0)
    .sort((a, b) => rank(a) - rank(b))
    .map((place) => toAutocompletePlace(place, place.formatted ?? place.name ?? text));
}

/** An address, or a place without a known kind, shows its street. Any other place shows its `area`. */
function toNamedPlace(place: Place, area?: string): AutocompletePlace {
  const kind = [place.category, ...(place.categories ?? [])].map(kindOfCategory).find(Boolean);
  return {
    ...toAutocompletePlace(place, place.name ?? place.address_line1 ?? place.formatted ?? ""),
    kind,
    area: kind ? area : place.address_line2,
  };
}

const neighborhood = (place: Place) => place.quarter ?? place.district ?? place.suburb ?? place.city;

/** Finds places and addresses in the region of the destination. */
export async function searchNearby(text: string, language: string, near: Coordinates) {
  const places = await geocode("autocomplete", text, { limit: "8", lang: language, ...around(near) });
  return places.map((place) => toNamedPlace(place, neighborhood(place)));
}

/** Finds places and addresses anywhere. */
export async function searchWorldwide(text: string, language: string) {
  const places = await geocode("search", text, { limit: "6", lang: language });
  return places.map((place) => toNamedPlace(place, [place.city, place.country].filter(Boolean).join(", ")));
}

/** Lists places of the Geoapify categories, with the closest to the destination first. */
export async function listNearby(categories: string, language: string, near: Coordinates, radiusKm?: number) {
  const params = { categories, limit: "10", lang: language, ...around(near, radiusKm) };
  const places = await request("v2/places", new URLSearchParams(params));
  return places.filter(({ name }) => name).map((place) => toNamedPlace(place, neighborhood(place)));
}

export async function fetchAddress({ latitude, longitude }: Coordinates, language: string) {
  const params = { lat: String(latitude), lon: String(longitude), lang: language, format: "json" };
  const [place] = await request("v1/geocode/reverse", new URLSearchParams(params));
  // The closest place may have a name of its own, such as a statue of the fountain that was searched.
  return place?.name ? place.address_line2 : place?.formatted;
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
