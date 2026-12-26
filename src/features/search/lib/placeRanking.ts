import type { AutocompletePlace, Coordinates } from "../types";
import { kindOfWord, type PlaceKind } from "./placeKinds";

/** Words too common to tell one place from another. */
const FILLER = new Set(
  "a o as os e em no na de do da dos das di del della dei la le el al the of".split(" ")
);
const MATCH = 0.6;
const SAME_PLACE_METERS = 300;

function splitWords(text: string): string[] {
  const plain = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return plain.match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** The words of a text without the common ones, unless it has no others. */
export function tellingWords(text: string): string[] {
  const words = splitWords(text);
  const telling = words.filter((word) => !FILLER.has(word));
  return telling.length ? telling : words;
}

/** The words that name a place. "Restaurante Mocotó" is looked up as "mocoto". */
function nameWords(text: string): string[] {
  const words = tellingWords(text);
  const name = words.filter((word) => !kindOfWord(word));
  return name.length ? name : words;
}

/**
 * Whether one name is the other with more words: "Christ the Redeemer Statue" and "Christ the Redeemer".
 * One word is not enough, because "Sushi Leblon" is not the neighborhood of Leblon.
 */
export function isSameName(a: string, b: string): boolean {
  const [shorter, longer] = [nameWords(a), nameWords(b)].sort((x, y) => x.length - y.length);
  return (
    (shorter.length > 1 || (shorter.length === 1 && longer.length === 1)) &&
    shorter.every((word) => longer.includes(word))
  );
}

/** The kind of place, when the traveler typed only that, such as "museu". */
export function searchedKind(text: string): PlaceKind | undefined {
  const words = splitWords(text);
  return words.length === 1 ? kindOfWord(words[0]) : undefined;
}

function share(words: string[], isFound: (word: string, index: number) => boolean): number {
  return words.length ? words.filter(isFound).length / words.length : 0;
}

/** Close enough for the distances in one destination. */
export function metersBetween(a: Coordinates, b: Coordinates): number {
  const metersPerDegree = 111_000;
  const north = (a.latitude - b.latitude) * metersPerDegree;
  const east = (a.longitude - b.longitude) * metersPerDegree * Math.cos((a.latitude * Math.PI) / 180);
  return Math.hypot(north, east);
}

function isSamePlace(a: AutocompletePlace, b: AutocompletePlace, maxMeters: number): boolean {
  if (splitWords(a.name).join(" ") !== splitWords(b.name).join(" ")) return false;
  // A long street comes in several pieces, far from each other. Two shops of a chain are two places.
  if (!a.kind && a.area && a.area === b.area) return true;
  return metersBetween(a, b) < maxMeters;
}

/** Whether the name or the summary says that this is a place of the kind. */
export function isOfKind(kind: PlaceKind, { name, summary = "" }: AutocompletePlace): boolean {
  return splitWords(`${name} ${summary}`).some((word) => kindOfWord(word) === kind);
}

/** Lists a place once, with what each source knows about it. The first source wins. */
export function mergePlaces(places: AutocompletePlace[], maxMeters = SAME_PLACE_METERS): AutocompletePlace[] {
  const merged: AutocompletePlace[] = [];
  for (const place of places) {
    const index = merged.findIndex((other) => isSamePlace(other, place, maxMeters));
    if (index < 0) merged.push(place);
    else merged[index] = { ...place, ...merged[index] };
  }
  return merged;
}

/**
 * Keeps the places that have the typed words, with the same name first. The last word may be incomplete.
 * `known` places come from Wikipedia, which already compared the words, also with other names of the place.
 */
export function rankPlaces(
  text: string,
  known: AutocompletePlace[],
  others: AutocompletePlace[]
): AutocompletePlace[] {
  const typed = nameWords(text);
  const typedName = splitWords(text).join(" ");
  const isFound = (place: AutocompletePlace) => {
    const available = splitWords(`${place.name} ${place.formatted ?? ""}`);
    return (word: string, index: number) =>
      available.some((other) => (index === typed.length - 1 ? other.startsWith(word) : other === word));
  };
  const matches = [
    ...known.map((place) => ({ place, found: 1, isKnown: true })),
    ...others
      .map((place) => ({ place, found: share(typed, isFound(place)), isKnown: false }))
      .filter(({ found }) => found >= MATCH),
  ].map((match) => ({
    ...match,
    sameName: splitWords(match.place.name).join(" ") === typedName,
    precision: share(nameWords(match.place.name), (word) => typed.includes(word)),
  }));

  matches.sort(
    (a, b) =>
      Number(b.sameName) - Number(a.sameName) ||
      b.found - a.found ||
      Number(b.isKnown) - Number(a.isKnown) ||
      (a.isKnown ? 0 : b.precision - a.precision)
  );
  return mergePlaces(matches.map(({ place }) => place));
}
