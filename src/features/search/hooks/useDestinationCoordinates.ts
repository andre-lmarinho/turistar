"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchPlaceSuggestions } from "../lib/placeSuggestions";

export function useDestinationCoordinates(destination?: string) {
  const { data } = useQuery({
    queryKey: ["destination-coordinates", destination],
    enabled: !!destination,
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async ({ signal }) => {
      try {
        const [first] = await fetchPlaceSuggestions("city-country", destination ?? "", signal);
        return first?.latitude != null && first.longitude != null
          ? { lat: first.latitude, lng: first.longitude }
          : null;
      } catch (error) {
        if (!signal.aborted) {
          console.warn("Destination coordinates lookup failed", {
            operation: "destinationCoordinates",
            destination,
            error,
          });
        }
        return null;
      }
    },
  });
  return data ?? null;
}
