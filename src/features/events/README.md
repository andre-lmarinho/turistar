# Events and synchronization

This feature saves activity and day changes as events. The UI shows local edits before the server confirms them.
One reducer applies local edits, drag previews, and saved events.

## Main files

| File                                                                       | Responsibility                                                                                                   |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [usePlannerDocument.ts](../../modules/planner/hooks/usePlannerDocument.ts) | Provides activity and date actions to the UI.                                                                    |
| [planOperations.ts](lib/planOperations.ts)                                 | Builds events for moves and date changes. A move names the destination day and, when present, the next activity. |
| [usePlanCollaboration.ts](hooks/usePlanCollaboration.ts)                   | Keeps confirmed state and pending edits, sends requests and handles server updates.                              |
| [eventReducer.ts](lib/eventReducer.ts)                                     | Applies each change to the document.                                                                             |
| [EventsService.ts](services/EventsService.ts)                              | Builds the next snapshot and appends the event batch through the repository.                                     |

A [PlanOperation](types.ts) has a `type` and `payload`. The hook assigns an ID when it queues the operation. The server assigns its version and timestamp.

## How it works

```text
UI action -> dispatch -> pending queue -> immediate render
                              |
                        one append at a time
                              |
HTTP response / realtime -> confirmed state -> reapply pending edits
```

The UI shows `pending.reduce(applyEvent, confirmed.days)`. `dispatch` reads this state, so each edit includes previous local edits before React renders again.
Local edits do not change the confirmed version. The return value from `dispatch` tells the caller whether the hook queued an operation. It does not confirm a server save.

Each hook session sends one append request at a time. Users can make more edits while the request is pending.
When the server confirms events, the hook removes their IDs from the queue and reapplies the remaining edits.
The hook processes HTTP and Realtime events in version order. Older fetch responses do not replace newer confirmed state.

During the initial load, the hook uses the days from the page. After the load, the hook applies local edits to the server state.
If the server document is empty at version zero, the first edit also sends `day.created` events for all initial days.
These events keep day labels and empty days. Opening the planner alone does not save the days.

Each plan has its own session. When the user opens a different plan, the UI resets selection and form state.
The hook ignores responses from the previous session.

## Conflicts and retry

`append_plan_events` locks the snapshot and checks `base_version`. A version mismatch returns the current version and **an empty event list**. The client fetches the missing events and retries against the updated version, with a limit on consecutive conflict retries.

The database stores client event IDs in `plan_events.event_id`. That column has no uniqueness constraint.
The server can save a write even if the client does not receive the response.
Before a retry, the client requests history from its previous confirmed version. It removes pending IDs that the server already saved.
A request from a newer snapshot version can skip those IDs and duplicate the write.

Edits with errors stay visible. The banner offers Retry and asks for confirmation before it discards unsynced changes.
Discard clears pending edits, closes the editor, and refreshes the document. It keeps edits that the server already saved.
For validation and permission errors, the user must correct the cause or discard the edits.

## Realtime recovery

On `SUBSCRIBED`, the hook requests missed events. This includes reconnects.
If a request is already pending, the hook sends another request after it completes. The second request covers events from before the subscription became ready.

Events that arrive out of order wait in a buffer. Missing versions trigger a fetch. If that fetch leaves a buffered gap, the error clears when the missing versions arrive and the queue resumes automatically. Other errors, including failed appends whose outcome is unknown, still require Retry.

## Editing behavior

- **Activity dialog:** saves only changed fields, so changing a title preserves another collaborator's notes. A new activity stays in a local draft until creation is accepted. If its day was removed, the editor keeps the draft so the user can choose another day and try again.
- **Coordinates:** `null` removes a coordinate. An omitted field keeps its value. Zero is valid. JSON serialization omits `undefined`.
  The event schema in tRPC and `EventsService` rejects non-finite coordinates before the service builds a snapshot or saves events.
- **Drag and drop:** The UI stores the active ID and destination. The reducer builds the preview from current data.
  A drop sends one move. A cancel clears the preview.
- **Dates:** shifting a range without changing its length keeps activities on the same trip-day. Resizing keeps overlapping dates and moves activities from removed days to the first or last remaining day.

The reducer applies events in server version order. Edits to different fields combine. For the same field, the later event wins.
A move uses the activity ID even if the source day changes. The reducer ignores edits and deletes for missing activities and moves to missing days.
An activity creation event for a missing day also makes that day. This behavior supports older events.

Numeric midpoint positions determine order. Positions can be equal, and replay must follow server versions. The ordering scheme is not a CRDT.

## Limits

The hook keeps pending edits in memory. A reload, a closed page, or a different plan can remove unsynced changes.
Offline support needs persistent local storage and rules for offline conflicts.

## Tests

Run the affected suites and type check with:

```sh
pnpm exec vitest run src/features/events src/features/activity/lib/dayOperations.test.ts src/modules/planner
pnpm typecheck:ci
```

Use `pnpm exec vitest run <paths>` to select suites. `pnpm test -- <paths>` can select the entire suite.

Tests cover edits during pending requests, retry after a lost response, version gaps, and reconnects.
They also cover date changes, drag previews, and form drafts. The tests control network timing.
For latency on a hosted deployment, use a browser against a preview.

## Related docs

- [Architecture](../../../docs/ARCHITECTURE.md)
- [Snapshots](../snapshots/README.md)
- [Contributing](../../../CONTRIBUTING.md)
- [Feature guide](../README.md)
