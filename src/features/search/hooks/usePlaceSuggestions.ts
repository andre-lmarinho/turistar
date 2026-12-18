"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchPlaceSuggestions } from "../lib/placeSuggestions";
import type { PlaceSearch } from "../types";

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

export function usePlaceSuggestions(
  source: PlaceSearch,
  text: string,
  latitude?: number,
  longitude?: number
) {
  return useQuery({
    queryKey: ["place-suggestions", source, text, latitude, longitude],
    enabled: !!text,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      await settle(signal);
      return fetchPlaceSuggestions(source, text, signal, latitude, longitude);
    },
  });
}
