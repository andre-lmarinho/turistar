"use client";

import { useEffect, useRef } from "react";
import type { AutocompletePlace, PlaceDetails } from "../types";

export function getPlaceSelectionValues(selection: AutocompletePlace) {
  const name = selection.name.trim();
  const comma = name.indexOf(",");
  const title = comma > 0 && comma < name.length / 2 ? name.slice(0, comma).trim() : name;
  return {
    title,
    address: selection.formatted || selection.name,
    description: selection.description,
    latitude: selection.latitude,
    longitude: selection.longitude,
    imageUrl: selection.imageUrl,
  };
}

/** The values of a place with its address and photo. A failed lookup gives what the place already has. */
export async function loadPlaceValues(selection: AutocompletePlace, signal?: AbortSignal) {
  const fallback = getPlaceSelectionValues(selection);
  const { placeId, latitude, longitude } = selection;
  const params = new URLSearchParams(placeId ? { placeId } : { lat: `${latitude}`, lon: `${longitude}` });
  try {
    const response = await fetch(`/api/places/details?${params}`, { signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const details: PlaceDetails = await response.json();
    return {
      ...fallback,
      address: details.address || fallback.address,
      description: details.description || fallback.description,
      imageUrl: fallback.imageUrl ?? details.imageUrl,
    };
  } catch (error) {
    if (!signal?.aborted) {
      console.warn("Place details lookup failed", {
        operation: "placeDetails",
        placeId,
        latitude,
        longitude,
        error,
      });
    }
    return fallback;
  }
}

export function usePlaceSelection() {
  const pending = useRef<AbortController | null>(null);
  const cancelSelection = () => pending.current?.abort();
  // biome-ignore lint/plugin/no-use-effect: aborts a place lookup that outlives the component.
  useEffect(() => () => pending.current?.abort(), []);

  const selectPlace = async (selection: AutocompletePlace) => {
    cancelSelection();
    const controller = new AbortController();
    pending.current = controller;
    const values = await loadPlaceValues(selection, controller.signal);
    return controller.signal.aborted ? null : values;
  };

  return { selectPlace, cancelSelection };
}
