import "server-only";

import { type Coordinates, metersBetween } from "@/lib/coordinates";

import type { GuideListing } from "../lib/guideListings";
import type { PlaceKind } from "../lib/placeKinds";
import {
  isOfKind,
  isSameName,
  isSamePlace,
  isTranslatedName,
  mergePlaces,
  type NameParts,
  splitName,
} from "../lib/placeRanking";
import type { AutocompletePlace, HighlightGroup, Highlights } from "../types";
import { listNearby } from "./GeoapifyService";
import { fetchWikidataNames } from "./WikidataService";
import { type KnownPlace, listWellKnown } from "./WikipediaService";
import { listGuidePlaces } from "./WikivoyageService";

const RADIUS_KM = 15;
const MAX_PLACES = 30;
/** Some are repeated. A large city has a thousand, and comparing them all takes most of a second. */
const MAX_CANDIDATES = 2 * MAX_PLACES;
/** With fewer places than this, a group also gets the closest ones of its categories. */
const FEW_PLACES = 6;
/** How far apart two sources can put one place. */
const SAME_SPOT_METERS = 150;
/** Sources put a beach or a park anywhere along it. */
const SAME_NAME_METERS = 3000;

/** Kinds that are worth a visit even when no guide mentions the place. */
const FAMOUS_KINDS: Partial<Record<PlaceKind, HighlightGroup>> = {
  museum: "see",
  viewpoint: "see",
  worship: "see",
  market: "see",
  beach: "do",
  park: "do",
};

/** Geoapify categories. A small town has many churches and squares that nobody travels to see. */
const NEAREST: Record<HighlightGroup, string> = {
  see: "tourism.attraction,tourism.sights.castle,entertainment.museum",
  do: "beach,national_park,leisure.park.nature_reserve,entertainment.zoo,entertainment.theme_park",
  eat: "catering.restaurant,catering.cafe",
};

/**
 * Suggests what to see, do and eat in a destination. The travel guides choose the places. Wikipedia puts
 * the famous ones first, with a photo and their name in the language of the traveler.
 */
export async function listHighlights(language: string, near: Coordinates): Promise<Highlights> {
  const [listings, articles] = await Promise.all([
    listGuidePlaces(near, RADIUS_KM),
    listWellKnown(language, near, RADIUS_KM),
  ]);

  const recommended: Item[] = [];
  const famous: Item[] = [];
  const matched = new Set<GuideListing>();
  const named = listings.map((listing) => ({ listing, name: splitName(listing.name) }));
  for (const article of articles) {
    const titles = article.titles.map(splitName);
    const about = named
      .filter(({ listing, name }) => isAbout(article, titles, listing, name))
      .map(({ listing }) => listing);
    for (const listing of about) matched.add(listing);
    const group = about[0]?.group ?? groupOfName(article.place.name);
    if (group) (about.length ? recommended : famous).push({ group, place: article.place });
  }
  const others = await toItems(
    listings.filter((listing) => !matched.has(listing)),
    language,
    near
  );
  const items = [...recommended, ...others, ...famous];

  const suggest = async (group: HighlightGroup) => {
    const places = items
      .filter((item) => item.group === group)
      .slice(0, MAX_CANDIDATES)
      .map(({ place }) => place);
    const nearest = places.length < FEW_PLACES ? await listNearest(group, language, near) : [];
    return mergePlaces([...places, ...nearest], isRepeated);
  };
  const [see, activities, eat] = await Promise.all([suggest("see"), suggest("do"), suggest("eat")]);
  // One source can say that a beach is there to see, and another that it is something to do.
  const toDo = mergePlaces([...see, ...activities], isRepeated).slice(see.length);
  return { see: see.slice(0, MAX_PLACES), do: toDo.slice(0, MAX_PLACES), eat: eat.slice(0, MAX_PLACES) };
}

interface Item {
  group: HighlightGroup;
  place: AutocompletePlace;
}

function isAbout(
  { wikidataId, place }: KnownPlace,
  titles: NameParts[],
  listing: GuideListing,
  name: NameParts
): boolean {
  if (listing.wikidataId === wikidataId) return true;
  const { group, latitude, longitude } = listing;
  // A restaurant often has the name of its neighborhood, which is what the article is about.
  if (group === "eat" || latitude === undefined || longitude === undefined) return false;
  const meters = metersBetween(place, { latitude, longitude });
  // No two parks are at one spot, so this also finds a park that has an article in one language only.
  const isSamePark =
    meters < SAME_SPOT_METERS &&
    name.types.includes("park") &&
    titles.some(({ types }) => types.includes("park"));
  return isSamePark || titles.some((title) => isSameNameWithin(meters, name, title));
}

/** Whether two sources suggest one place, each with its own name for it. */
const isRepeated = (a: AutocompletePlace, b: AutocompletePlace) =>
  isSamePlace(a, b) || isSameNameWithin(metersBetween(a, b), splitName(a.name), splitName(b.name));

const isSameNameWithin = (meters: number, a: NameParts, b: NameParts) =>
  (meters < SAME_SPOT_METERS && isSameName(a, b)) || (meters < SAME_NAME_METERS && isTranslatedName(a, b));

/** Listings that no article is about, with the closest first. The guide of a region also has places far away. */
async function toItems(listings: GuideListing[], language: string, near: Coordinates): Promise<Item[]> {
  const nearby = listings
    .flatMap(({ group, name, latitude, longitude, wikidataId }) =>
      latitude === undefined || longitude === undefined
        ? []
        : [{ group, wikidataId, place: { name, latitude, longitude } }]
    )
    .map((item) => ({ ...item, meters: metersBetween(near, item.place) }))
    .filter(({ meters }) => meters <= RADIUS_KM * 1000)
    .sort((a, b) => a.meters - b.meters);
  // The guide is in English.
  const ids = language === "en" ? [] : nearby.flatMap(({ wikidataId }) => wikidataId ?? []);
  const names = await fetchWikidataNames(ids, language);
  return nearby.map(({ group, wikidataId = "", place }) => ({
    group,
    place: { ...place, name: names.get(wikidataId) ?? place.name },
  }));
}

/** Without these, the other sources still have places to show. */
async function listNearest(group: HighlightGroup, language: string, near: Coordinates) {
  try {
    return await listNearby(NEAREST[group], language, near, RADIUS_KM);
  } catch (error) {
    console.error("Nearest places lookup failed", { group }, error);
    return [];
  }
}

function groupOfName(name: string): HighlightGroup | undefined {
  const kinds = Object.keys(FAMOUS_KINDS) as PlaceKind[];
  const kind = kinds.find((candidate) => isOfKind(candidate, { name }));
  return kind && FAMOUS_KINDS[kind];
}
