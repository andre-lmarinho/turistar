import "server-only";

import type { Coordinates } from "@/lib/coordinates";

import { categoryOfKind } from "../lib/placeKinds";
import { isOfKind, mergePlaces, rankPlaces, searchedKind } from "../lib/placeRanking";
import type { AutocompletePlace } from "../types";
import { listNearby, searchNearby, searchWorldwide } from "./GeoapifyService";
import { searchWikipedia } from "./WikipediaService";

const MAX_RESULTS = 6;
/** Well-known places that open the list of a kind, such as the Vatican Museums for "museum". */
const MAX_KNOWN_OF_KIND = 3;

/**
 * Suggests places and addresses. The rest of the world appears only when nothing in the region of the
 * destination matches what the traveler typed.
 */
export async function searchPlaces(
  text: string,
  language: string,
  near?: Coordinates | null
): Promise<AutocompletePlace[]> {
  const kind = searchedKind(text);
  if (kind && near) {
    const [known, places] = await Promise.all([
      searchWikipedia(text, language, near),
      listNearby(categoryOfKind(kind), language, near),
    ]);
    const wellKnown = known.filter((place) => isOfKind(kind, place)).slice(0, MAX_KNOWN_OF_KIND);
    const listed = mergePlaces([...wellKnown, ...places]);
    if (listed.length) return listed.slice(0, MAX_RESULTS);
  }

  const [knownNearby, nearby] = near
    ? await Promise.all([searchWikipedia(text, language, near), searchNearby(text, language, near)])
    : [[], []];
  const matchesNearby = rankPlaces(text, knownNearby, nearby);
  if (matchesNearby.length) return matchesNearby.slice(0, MAX_RESULTS);

  const [known, places] = await Promise.all([
    searchWikipedia(text, language),
    searchWorldwide(text, language),
  ]);
  const matches = rankPlaces(text, known, places);
  // A misspelled name matches nothing here, but the sources may still have understood it.
  return (matches.length ? matches : mergePlaces([...nearby, ...places])).slice(0, MAX_RESULTS);
}
