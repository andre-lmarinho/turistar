import type { Coordinates } from "@/lib/coordinates";

import type { PlaceKind } from "./lib/placeKinds";

export interface AutocompletePlace extends Coordinates {
  name: string;
  placeId?: string;
  formatted?: string;
  description?: string;
  kind?: PlaceKind;
  /** What the place is, in a few words. */
  summary?: string;
  /** Where it is: the neighborhood, the street, or the city and country when it is far away. */
  area?: string;
  imageUrl?: string;
  /** The ISO code, or the name when the provider has no code. */
  country?: string;
}

/** A place that the traveler typed or picked. Only a picked one has more than its name. */
export type Destination = Pick<AutocompletePlace, "name"> & Partial<AutocompletePlace>;

/** Each kind of search has its own route under /api/places. */
export type PlaceSearch = "city-country" | "search";

export type Suggestions = { results: AutocompletePlace[] };

export type PlaceDetails = {
  address?: string;
  description?: string;
  imageUrl?: string;
};

export const MIN_SEARCH_LENGTH = 3;

/** What travelers do with a place. */
export type HighlightGroup = "see" | "do" | "eat";

/** Places to suggest in a destination, with the best known first. */
export type Highlights = Record<HighlightGroup, AutocompletePlace[]>;

/** How far from the destination a place still belongs to the trip. */
export const REGION_RADIUS_KM = 40;
