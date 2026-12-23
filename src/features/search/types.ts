export interface AutocompletePlace {
  name: string;
  latitude: number;
  longitude: number;
  placeId?: string;
  formatted?: string;
  description?: string;
  category?: string;
  /** The ISO code, or the name when the provider has no code. */
  country?: string;
}

/** Each kind of search has its own route under /api/places. */
export type PlaceSearch = "city-country" | "search";

export type PlaceDetails = {
  address?: string;
  description?: string;
  imageUrl?: string;
};

export const MIN_SEARCH_LENGTH = 3;
