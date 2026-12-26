# 0001. Save itinerary edits as versioned events

- **Status:** Accepted
- **Since:** 2025-09-27 ([#219](https://github.com/andre-lmarinho/turistar/pull/219))

## Context

Several people edit the same trip at the same time. An edit must show at once for the person who
makes it, reach the others in real time, and survive a lost response or a reconnect without being
applied twice or in the wrong order.

## Decision

Days and activities are not saved as a document the browser overwrites. Each change is an operation,
such as `activity.updated`, saved in `plan_events` with a version scoped to the plan.

- The browser queues operations and shows `pending.reduce(applyEvent, confirmed.days)`, so edits
  appear before the server confirms them.
- It sends one append at a time with the version it last confirmed. `append_plan_events` locks the
  snapshot, checks that version, and saves the events and the next snapshot in one transaction.
- On a version mismatch, the browser fetches the missing events and retries.
- HTTP responses and Supabase Realtime feed the same reducer, which applies events in version order.

Plan metadata, expenses, and members stay as ordinary rows with their own procedures.

## Consequences

- Concurrent edits to different fields combine, and the later event wins for the same field.
- The order is a numeric midpoint position. It is not a CRDT, and replay must follow server versions.
- Pending edits first lived in memory, so a reload lost them. Since
  [#727](https://github.com/andre-lmarinho/turistar/pull/727) the browser keeps them in `localStorage`,
  and edits made offline follow the same conflict rules as any other.
- `plan_events.event_id` has no uniqueness constraint. Before a retry, the browser reads history to
  drop IDs the server already saved.

[Events and synchronization](../../src/features/events/README.md) covers the queue, retries, and recovery in detail.
