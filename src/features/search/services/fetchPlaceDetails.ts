import "server-only";

import type { Coordinates } from "@/lib/coordinates";

import type { PlaceDetails } from "../types";
import { fetchAddress, fetchGeoapifyPlaceDetails } from "./GeoapifyService";
import { fetchWikidataImage } from "./WikidataService";

export async function fetchPlaceDetails(placeId: string): Promise<PlaceDetails> {
  const { formatted, description, wikidataId } = await fetchGeoapifyPlaceDetails(placeId);
  return {
    address: formatted,
    description,
    imageUrl: wikidataId ? await fetchWikidataImage(wikidataId) : undefined,
  };
}

/** Details of a place that only Wikipedia found. The search already has its picture. */
export async function fetchPointDetails(point: Coordinates, language: string): Promise<PlaceDetails> {
  return { address: await fetchAddress(point, language) };
}
