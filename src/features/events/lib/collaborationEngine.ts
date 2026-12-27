import type { Itinerary } from "@/features/activity/types";
import type { EventInsert, EventRecord, PlanOperation, Snapshot } from "../types";
import { applyEvent, reduceEvents } from "./eventReducer";

export type CollaborationQueue = {
  loaded: boolean;
  confirmed: Snapshot;
  pending: EventInsert[];
  received: Map<number, EventRecord>;
};

/** The same event can arrive twice, from Realtime and from the HTTP answer, and in any order. */
export function acknowledgeEvents(
  { loaded, confirmed, pending, received: held }: CollaborationQueue,
  events: EventRecord[]
): CollaborationQueue {
  const received = new Map(held);
  for (const event of events) received.set(event.version, event);
  if (!loaded) return { loaded, confirmed, pending, received };

  for (const event of [...received.values()].sort((a, b) => a.version - b.version)) {
    if (event.version > confirmed.version + 1) break;
    if (event.version > confirmed.version) {
      confirmed = { ...applyEvent(confirmed, event), version: event.version };
    }
    pending = pending.filter((pendingEvent) => pendingEvent.id !== event.id);
    received.delete(event.version);
  }
  return { loaded, confirmed, pending, received };
}

/** Brings a snapshot up to date with later events. Returns null when an event in between is missing. */
export function catchUp(snapshot: Snapshot, events: EventRecord[]): Snapshot | null {
  const later = events.filter((event) => event.version > snapshot.version);
  if (later.some((event, index) => event.version !== snapshot.version + index + 1)) return null;
  return { version: snapshot.version + later.length, ...reduceEvents(snapshot, later) };
}

export function projectPending({ days, ideas }: Snapshot, pending: EventInsert[]): Itinerary {
  return pending.reduce(applyEvent, { days, ideas });
}

export function toEventInserts(operations: PlanOperation[]): EventInsert[] {
  return operations.map((operation) => ({ ...operation, id: crypto.randomUUID() }));
}
