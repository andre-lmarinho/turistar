import { z } from "zod";

import { ItinerarySchema } from "@/features/activity/types";

import { EventInsertSchema } from "../types";

const KEY_PREFIX = "turistar.trip.";

const LocalCopySchema = z.object({
  confirmed: ItinerarySchema.extend({ version: z.number() }),
  pending: z.array(EventInsertSchema),
  /** The pending edits already create the days of a new plan. */
  seedQueued: z.boolean(),
  syncedAt: z.number(),
});

type LocalCopy = z.infer<typeof LocalCopySchema>;

/** People can take turns in one browser, and each one has their own edits. */
export function localCopyKey(planId: string, viewerUserId: string): string {
  return `${KEY_PREFIX}${planId}.${viewerUserId}`;
}

export function readLocalCopy(key: string): LocalCopy | null {
  try {
    return LocalCopySchema.parse(JSON.parse(window.localStorage.getItem(key) ?? ""));
  } catch {
    return null;
  }
}

/** Replaces the copy. Null removes it. */
export function writeLocalCopy(key: string, copy: LocalCopy | null): void {
  try {
    if (copy) window.localStorage.setItem(key, JSON.stringify(copy));
    else window.localStorage.removeItem(key);
  } catch {
    // The browser blocks storage or has no space left. The edits stay in memory.
  }
}

export function clearLocalCopies(): void {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith(KEY_PREFIX)) window.localStorage.removeItem(key);
    }
  } catch {
    // Without access to storage, there is no copy.
  }
}
