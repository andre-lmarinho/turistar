import type { DayPlan } from "@/features/activity/types";
import type { EventInsert, EventRecord, PlanOperation, Snapshot } from "../types";
import { applyEvent, reduceEvents } from "./eventReducer";

/**
 * Transport-independent collaboration decisions.
 *
 * The React hook owns lifecycle (in-flight promises, generations); this module owns the
 * ordered confirmation path so it can be tested without rendering.
 */
export type CollaborationQueue = {
  loaded: boolean;
  confirmed: Snapshot;
  pending: EventInsert[];
  received: Map<number, EventRecord>;
};

/**
 * Buffers delivered events and confirms them in version order.
 *
 * HTTP responses and realtime deliveries share one ordered confirmation path: an event
 * confirms only when it is exactly `confirmed.version + 1`; anything ahead is held until
 * the gap fills. Confirmed events remove matching pending edits by ID, so the same event
 * delivered twice (realtime + HTTP) acknowledges once.
 */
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
      confirmed = { days: applyEvent(confirmed.days, event), version: event.version };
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
  return { version: snapshot.version + later.length, days: reduceEvents(snapshot.days, later) };
}

/** Confirmed days with pending local edits applied, for rendering. */
export function projectPendingDays(confirmed: Snapshot, pending: EventInsert[]): DayPlan[] {
  return pending.reduce(applyEvent, confirmed.days);
}

export function toEventInserts(operations: PlanOperation[]): EventInsert[] {
  return operations.map((operation) => ({ ...operation, id: crypto.randomUUID() }));
}
