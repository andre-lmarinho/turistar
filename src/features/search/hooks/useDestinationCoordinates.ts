"use client";

import { useQuery } from "@tanstack/react-query";

import { type Coordinates, coordinatesOf } from "@/lib/coordinates";

import { fetchPlaces } from "../lib/placesApi";
import type { Suggestions } from "../types";

export function useDestinationCoordinates(destination?: string): Coordinates | null {
  const { data } = useQuery({
    queryKey: ["destination-coordinates", destination],
    enabled: !!destination,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    queryFn: async ({ signal }) => {
      const { results } = await fetchPlaces<Suggestions>("city-country", { text: destination }, signal);
      return coordinatesOf(results[0] ?? {});
    },
  });
  return data ?? null;
}
