import "server-only";

import type { Coordinates } from "@/lib/coordinates";

import { commonsImageUrl } from "../lib/commonsImage";
import { tellingWords } from "../lib/placeRanking";
import { type AutocompletePlace, REGION_RADIUS_KM } from "../types";
import { nearPoint, searchPages } from "./wikimedia";

interface Page {
  title: string;
  description?: string;
  coordinates?: { lat: number; lon: number }[];
  thumbnail?: { source: string };
  pageimage?: string;
  pageprops?: { wikibase_item?: string; page_image_free?: string };
  langlinks?: { title: string }[];
}

/** Finds well-known places by the title of their article, which also covers their other names. */
export async function searchWikipedia(
  text: string,
  language: string,
  near?: Coordinates
): Promise<AutocompletePlace[]> {
  const words = tellingWords(text);
  if (!words.length) return [];
  const title = words.map((word, index) => `intitle:${word}${index === words.length - 1 ? "*" : ""}`);
  const search = [...title, ...(near ? [nearPoint(near, REGION_RADIUS_KM)] : [])].join(" ");
  const pages = await searchPages<Page>(`${language}.wikipedia.org`, search, {
    gsrlimit: "5",
    prop: "coordinates|pageimages|description",
    piprop: "name|thumbnail",
  });
  return pages.flatMap(toPlace);
}

/** A place that has an article. */
export interface KnownPlace {
  wikidataId: string;
  /** Its names in the language of the traveler and in English. */
  titles: string[];
  place: AutocompletePlace;
}

/**
 * Everything near a point that has an article, with the most linked first. Not all of it is worth a visit.
 * The English edition has more positions, and they are better: the Portuguese one puts the Pantheon 900 m away.
 */
export async function listWellKnown(
  language: string,
  near: Coordinates,
  radiusKm: number
): Promise<KnownPlace[]> {
  const [own, english] = await Promise.all([
    listArticles(language, near, radiusKm),
    language === "en" ? [] : listArticles("en", near, radiusKm, language),
  ]);
  const byId = new Map(english.map((known) => [known.wikidataId, known]));
  const rankOf = new Map(english.map(({ wikidataId }, rank) => [wikidataId, rank]));
  for (const [rank, { wikidataId, titles, place }] of own.entries()) {
    const other = byId.get(wikidataId);
    byId.set(wikidataId, {
      wikidataId,
      titles: [...titles, ...(other?.titles ?? [])],
      place: {
        ...place,
        latitude: other?.place.latitude ?? place.latitude,
        longitude: other?.place.longitude ?? place.longitude,
        imageUrl: place.imageUrl ?? other?.place.imageUrl,
      },
    });
    rankOf.set(wikidataId, Math.min(rank, rankOf.get(wikidataId) ?? rank));
  }
  const rank = ({ wikidataId }: KnownPlace) => rankOf.get(wikidataId) ?? 0;
  return [...byId.values()].sort((a, b) => rank(a) - rank(b));
}

/** With `translation`, the name is the title in that language, and an article without one is left out. */
async function listArticles(edition: string, near: Coordinates, radiusKm: number, translation?: string) {
  const pages = await searchPages<Page>(`${edition}.wikipedia.org`, nearPoint(near, radiusKm), {
    prop: `coordinates|pageprops|${translation ? "langlinks" : "description"}`,
    ppprop: "wikibase_item|page_image_free",
    gsrlimit: "500",
    colimit: "500",
    ...(translation && { lllang: translation, lllimit: "500" }),
  });
  return pages.flatMap((page): KnownPlace[] => {
    const position = page.coordinates?.[0];
    const title = translation ? page.langlinks?.[0]?.title : page.title;
    const { wikibase_item: wikidataId, page_image_free: image } = page.pageprops ?? {};
    if (!position || !title || !wikidataId) return [];
    const name = withoutQualifier(title);
    return [
      {
        wikidataId,
        titles: translation ? [name, page.title] : [name],
        place: {
          name,
          latitude: position.lat,
          longitude: position.lon,
          summary: page.description,
          imageUrl: image && commonsImageUrl(image),
        },
      },
    ];
  });
}

/** "Panteão (Roma)" names the city only to tell the articles apart. */
const withoutQualifier = (title: string) => title.replace(/ \([^)]*\)$/, "");

function toPlace({ title, description, coordinates, thumbnail, pageimage }: Page): AutocompletePlace[] {
  const position = coordinates?.[0];
  if (!position) return [];
  // Other pictures belong to one Wikipedia only, and their license may not allow use elsewhere.
  const isShared = thumbnail?.source.includes("/wikipedia/commons/");
  return [
    {
      name: withoutQualifier(title),
      latitude: position.lat,
      longitude: position.lon,
      summary: description,
      imageUrl: isShared && pageimage ? commonsImageUrl(pageimage) : undefined,
    },
  ];
}
