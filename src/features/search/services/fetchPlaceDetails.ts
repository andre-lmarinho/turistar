import "server-only";

import type { PlaceDetails } from "../types";
import { fetchGeoapifyPlaceDetails } from "./GeoapifyService";
import { fetchWikidataImage } from "./WikidataService";

export async function fetchPlaceDetails(placeId: string): Promise<PlaceDetails> {
  const { formatted, description, wikidataId } = await fetchGeoapifyPlaceDetails(placeId);
  return {
    address: formatted,
    description,
    imageUrl: wikidataId ? await fetchWikidataImage(wikidataId) : undefined,
  };
}
