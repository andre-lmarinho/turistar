"use client";

import { useQuery } from "@tanstack/react-query";

import type { Coordinates } from "@/lib/coordinates";

import { fetchPlaces } from "../lib/placesApi";
import type { Highlights } from "../types";

/** The places to suggest around a point. The browser keeps them until the page reloads. */
export function useHighlights(near: Coordinates | null) {
  return useQuery({
    queryKey: ["highlights", near],
    enabled: near !== null,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    queryFn: ({ signal }) => fetchPlaces<Highlights>("highlights", { near }, signal),
  });
}
