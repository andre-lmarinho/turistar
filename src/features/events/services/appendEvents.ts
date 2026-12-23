import "server-only";

import { reduceEvents } from "../lib/eventReducer";
import type { AppendResult, EventsRepository } from "../repositories/EventsRepository";
import type { EventInsert } from "../types";

/** Stores the events together with the snapshot they lead to, so a reader never has to replay them. */
export async function appendEvents(
  repo: EventsRepository,
  planId: string,
  baseVersion: number,
  events: EventInsert[]
): Promise<AppendResult> {
  const snapshot = await repo.fetchSnapshot(planId);
  // At another version the database refuses the events, so no snapshot is needed.
  const days = snapshot.version === baseVersion ? reduceEvents(snapshot.days, events) : undefined;
  return repo.appendEvents(planId, baseVersion, events, days);
}
