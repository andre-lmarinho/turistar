"use client";

import { useEffect } from "react";

import { keepTrip } from "./offlineTrip";

/** Keeps the trip in progress on this device, so it opens without internet. */
export function KeepTrip({ planId }: { planId: string }) {
  // biome-ignore lint/plugin/no-use-effect: hands the trip to the service worker.
  useEffect(() => {
    void keepTrip(planId);
  }, [planId]);
  return null;
}
