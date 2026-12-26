"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchPlaceSuggestions } from "../lib/placeSuggestions";

export function useDestinationCoordinates(destination?: string) {
  const { data } = useQuery({
    queryKey: ["destination-coordinates", destination],
    enabled: !!destination,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    queryFn: async ({ signal }) => {
      const [first] = await fetchPlaceSuggestions("city-country", destination ?? "", signal);
      return first ? { lat: first.latitude, lng: first.longitude } : null;
    },
  });
  return data ?? null;
}
