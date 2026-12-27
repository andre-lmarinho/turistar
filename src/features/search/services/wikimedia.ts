import "server-only";

import type { Coordinates } from "@/lib/coordinates";

import { SITE_URL } from "@/lib/urls/siteUrl";

const TIMEOUT_MS = 4000;

/** Reads from the API of a Wikimedia project, and keeps the answer for a day. */
export async function queryWikimedia<Body>(host: string, params: Record<string, string>): Promise<Body> {
  const query = new URLSearchParams({ format: "json", formatversion: "2", ...params });
  const response = await fetch(`https://${host}/w/api.php?${query}`, {
    // Without an address to contact, Wikimedia allows only 10 requests a minute.
    headers: { "User-Agent": `trip-planner/1.0 (${SITE_URL})` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "force-cache",
    next: { revalidate: 86400 },
  });
  if (!response.ok) throw new Error(`Wikimedia ${host}: HTTP ${response.status}`);
  return response.json();
}

/**
 * Searches the pages of a project, with the best match first. An outage or a refusal gives no pages,
 * because each caller has another source.
 */
export async function searchPages<Page>(
  host: string,
  search: string,
  params: Record<string, string>
): Promise<Page[]> {
  try {
    const { query } = await queryWikimedia<{ query?: { pages: (Page & { index: number })[] } }>(host, {
      action: "query",
      generator: "search",
      gsrsearch: search,
      ...params,
    });
    return (query?.pages ?? []).sort((a, b) => a.index - b.index);
  } catch (error) {
    console.error("Wikimedia search failed", { host }, error);
    return [];
  }
}

/** Pages with a position near a point. */
export const nearPoint = ({ latitude, longitude }: Coordinates, radiusKm: number) =>
  `nearcoord:${radiusKm}km,${latitude},${longitude}`;
