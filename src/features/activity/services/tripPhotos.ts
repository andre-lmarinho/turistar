import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { PhotoStorage } from "@/lib/storage/photoStorage";
import type { Database } from "@/supabase/types";

import { activityGroups } from "../lib/dayOperations";
import type { Itinerary } from "../types";

const folderOf = (planId: string) => `trips/${planId}`;

const photosIn = (itinerary: Itinerary) =>
  new Set(
    activityGroups(itinerary).flatMap(({ activities }) => activities.flatMap(({ photo }) => photo || []))
  );

/** Row-level security accepts the file only from someone on the trip. */
export function uploadTripPhoto(
  client: SupabaseClient<Database>,
  planId: string,
  image: string
): Promise<string> {
  return new PhotoStorage(client).upload(folderOf(planId), image);
}

/** Deletes the photos of the trip that were in the itinerary before a change and are not there after it. */
export async function discardUnusedPhotos(
  client: SupabaseClient<Database>,
  planId: string,
  before: Itinerary,
  after: Itinerary
): Promise<void> {
  const kept = photosIn(after);
  const unused = [...photosIn(before)].filter(
    (path) => !kept.has(path) && path.startsWith(`${folderOf(planId)}/`)
  );
  await new PhotoStorage(client).discard(unused);
}

/** For a trip that was just deleted. Nobody is on it anymore, so the client of a member has no access. */
export async function discardTripPhotos(client: SupabaseClient<Database>, planId: string): Promise<void> {
  await new PhotoStorage(client).discardFolder(folderOf(planId));
}
