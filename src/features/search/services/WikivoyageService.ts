import "server-only";

import type { Coordinates } from "@/lib/coordinates";

import { type GuideListing, parseListings } from "../lib/guideListings";
import { nearPoint, searchPages } from "./wikimedia";

interface Guide {
  revisions?: { slots: { main: { content: string } } }[];
}

/**
 * A large city has one guide for each district. Next.js keeps answers of up to 2 MB, and all the guides of
 * London in one answer are larger.
 */
const GUIDES_PER_REQUEST = 15;
const OFFSETS = [0, 1, 2].map((page) => page * GUIDES_PER_REQUEST);

/** Lists what the travel guides of the area recommend. Only the English edition covers most destinations. */
export async function listGuidePlaces(near: Coordinates, radiusKm: number): Promise<GuideListing[]> {
  const guides = await Promise.all(
    OFFSETS.map((offset) =>
      searchPages<Guide>("en.wikivoyage.org", nearPoint(near, radiusKm), {
        gsrlimit: String(GUIDES_PER_REQUEST),
        gsroffset: String(offset),
        prop: "revisions",
        rvprop: "content",
        rvslots: "main",
      })
    )
  );
  return guides.flat().flatMap(({ revisions }) => parseListings(revisions?.[0]?.slots.main.content ?? ""));
}
