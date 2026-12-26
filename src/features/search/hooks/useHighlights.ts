"use client";

import { useQuery } from "@tanstack/react-query";

import type { Highlights } from "../types";

/** The places to suggest around a point. The browser keeps them until the page reloads. */
export function useHighlights(near: { lat: number; lng: number } | null) {
  return useQuery({
    queryKey: ["highlights", near?.lat, near?.lng],
    enabled: near !== null,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    queryFn: async ({ signal }): Promise<Highlights> => {
      const params = new URLSearchParams({ lat: String(near?.lat), lon: String(near?.lng) });
      const response = await fetch(`/api/places/highlights?${params}`, { signal });
      if (!response.ok) throw new Error(`Highlights failed: HTTP ${response.status}`);
      return response.json();
    },
  });
}
