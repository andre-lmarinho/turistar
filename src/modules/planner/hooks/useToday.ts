"use client";

import { useSyncExternalStore } from "react";

import { formatDay } from "@/features/activity/lib/dayOperations";

const subscribe = () => () => {};

/** Today as a trip day ID in the traveler's time zone. The server cannot know it, so it renders null first. */
export function useToday(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => formatDay(new Date()).id,
    () => null
  );
}
