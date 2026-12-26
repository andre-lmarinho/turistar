import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { discardUnusedPhotos } from "@/features/activity/services/tripPhotos";
import type { Database } from "@/supabase/types";

import { reduceEvents } from "../lib/eventReducer";
import { type AppendResult, EventsRepository } from "../repositories/EventsRepository";
import type { EventInsert } from "../types";

/** Stores the events together with the snapshot they lead to, so a reader never has to replay them. */
export async function appendEvents(
  client: SupabaseClient<Database>,
  planId: string,
  baseVersion: number,
  events: EventInsert[]
): Promise<AppendResult> {
  const repo = new EventsRepository(client);
  const snapshot = await repo.fetchSnapshot(planId);
  // At another version the database refuses the events, so no snapshot is needed.
  const days = snapshot.version === baseVersion ? reduceEvents(snapshot.days, events) : undefined;
  const result = await repo.appendEvents(planId, baseVersion, events, days);
  if (days && result.events.length > 0) await discardUnusedPhotos(client, planId, snapshot.days, days);
  return result;
}
