import "server-only";

import { SITE_URL } from "@/lib/urls/siteUrl";

import { commonsImageUrl } from "../lib/commonsImage";
import { tellingWords } from "../lib/placeRanking";
import { type AutocompletePlace, type Coordinates, REGION_RADIUS_KM } from "../types";

interface Page {
  index: number;
  title: string;
  description?: string;
  coordinates?: { lat: number; lon: number }[];
  thumbnail?: { source: string };
  pageimage?: string;
}

const TIMEOUT_MS = 3000;

/**
 * Finds well-known places by the title of their article, which also covers their other names. An outage or
 * a refusal gives no places, because the search has another source.
 */
export async function searchWikipedia(
  text: string,
  language: string,
  near?: Coordinates
): Promise<AutocompletePlace[]> {
  const words = tellingWords(text);
  if (!words.length) return [];
  const title = words.map((word, index) => `intitle:${word}${index === words.length - 1 ? "*" : ""}`);
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    generator: "search",
    gsrlimit: "5",
    gsrsearch: [
      ...title,
      ...(near ? [`nearcoord:${REGION_RADIUS_KM}km,${near.latitude},${near.longitude}`] : []),
    ].join(" "),
    prop: "coordinates|pageimages|description",
    piprop: "name|thumbnail",
  });

  try {
    const response = await fetch(`https://${language}.wikipedia.org/w/api.php?${params}`, {
      // Without an address to contact, Wikimedia allows only 10 requests a minute.
      headers: { "User-Agent": `trip-planner/1.0 (${SITE_URL})` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "force-cache",
      next: { revalidate: 86400 },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body: { query?: { pages: Page[] } } = await response.json();
    return (body.query?.pages ?? []).sort((a, b) => a.index - b.index).flatMap(toPlace);
  } catch (error) {
    console.error("Wikipedia place search failed", { language, hasCoordinates: near !== undefined }, error);
    return [];
  }
}

function toPlace({ title, description, coordinates, thumbnail, pageimage }: Page): AutocompletePlace[] {
  const position = coordinates?.[0];
  if (!position) return [];
  // Other pictures belong to one Wikipedia only, and their license may not allow use elsewhere.
  const isShared = thumbnail?.source.includes("/wikipedia/commons/");
  return [
    {
      // "Panteão (Roma)" names the city only to tell the articles apart.
      name: title.replace(/ \([^)]*\)$/, ""),
      latitude: position.lat,
      longitude: position.lon,
      summary: description,
      imageUrl: isShared && pageimage ? commonsImageUrl(pageimage) : undefined,
    },
  ];
}
