"use client";

import { useQuery } from "@tanstack/react-query";

import type { Coordinates } from "@/lib/coordinates";

import { fetchPlaces } from "../lib/placesApi";
import type { PlaceSearch, Suggestions } from "../types";

const SETTLE_MS = 300;

/** Resolves once typing pauses. A newer query aborts the wait, so only the settled text is fetched. */
function settle(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, SETTLE_MS);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
}

export function usePlaceSuggestions(source: PlaceSearch, text: string, near?: Coordinates | null) {
  return useQuery({
    queryKey: ["place-suggestions", source, text, near],
    enabled: !!text,
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      await settle(signal);
      return (await fetchPlaces<Suggestions>(source, { text, near }, signal)).results;
    },
  });
}
