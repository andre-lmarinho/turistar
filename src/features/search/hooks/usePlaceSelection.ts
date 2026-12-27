"use client";

import { useEffect, useRef } from "react";

import { loadPlaceValues } from "../lib/placeValues";
import type { AutocompletePlace } from "../types";

export function usePlaceSelection() {
  const pending = useRef<AbortController | null>(null);
  const cancelSelection = () => pending.current?.abort();
  // biome-ignore lint/plugin/no-use-effect: aborts a place lookup that outlives the component.
  useEffect(() => () => pending.current?.abort(), []);

  const selectPlace = async (place: AutocompletePlace) => {
    cancelSelection();
    const controller = new AbortController();
    pending.current = controller;
    const values = await loadPlaceValues(place, controller.signal);
    return controller.signal.aborted ? null : values;
  };

  return { selectPlace, cancelSelection };
}
