# Events and synchronization

This feature saves activity and day changes as events. The UI shows local edits before the server confirms them.
One reducer applies local edits and saved events.

Start with [usePlanCollaboration.ts](hooks/usePlanCollaboration.ts), which owns the queue and recovery, and [eventReducer.ts](lib/eventReducer.ts), which applies each change.

A [PlanOperation](types.ts) has a `type` and `payload`. The hook assigns an ID when it queues the operation. The server assigns its version.

## How it works

```text
UI action -> dispatch -> pending queue -> immediate render
                              |
                        one append at a time
                              |
HTTP response / realtime -> confirmed state -> reapply pending edits
```

The UI shows `pending.reduce(applyEvent, confirmed)`. `dispatch` reads this state, so each edit includes previous local edits before React renders again.
Local edits do not change the confirmed version. The return value from `dispatch` tells the caller whether the hook queued an operation. It does not confirm a server save.

Each hook session sends one append request at a time. Users can make more edits while the request is pending.
When the server confirms events, the hook removes their IDs from the queue and reapplies the remaining edits.
The hook processes HTTP and Realtime events in version order. Older fetch responses do not replace newer confirmed state.

During the initial load, the hook uses the days from the page. After the load, the hook applies local edits to the server state.
If the server document is empty at version zero, the first edit also sends `day.created` events for all initial days.
These events keep day labels and empty days. Opening the planner alone does not save the days.

The planner page remounts the planner for each plan, so a session, the selection, and the forms belong to one plan.
The hook ignores responses that arrive after it unmounts.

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

## Without internet

[localCopy.ts](lib/localCopy.ts) stores one copy per trip and viewer in `localStorage`: the confirmed state, the pending edits, and the time of the last sync.
The hook writes it at each change while there are pending edits or the trip is in progress. Otherwise it removes it.

On open, the hook continues from the copy if it has pending edits or a newer version than the page.
The copy keeps its own confirmed version, so the first load asks for history from there and finds the edits that the server already saved.
Edits made without internet follow the same conflict rules as any other edit. The browser's `online` event retries after a failure.

The page itself comes from the service worker, [sw.js](../../../public/sw.js), which keeps one trip. Signing out removes the page and the copies.

## Editing behavior

- **Activity dialog:** saves only changed fields, so changing a title preserves another collaborator's notes. A new activity stays in a local draft until creation is accepted. If its day was removed, the editor keeps the draft so the user can choose another day and try again.
- **Coordinates:** `null` removes a coordinate. An omitted field keeps its value. Zero is valid. JSON serialization omits `undefined`.
  The event schema rejects non-finite coordinates in tRPC, before the service builds a snapshot or saves events.
- **Drag and drop:** `getActivityDestination` finds the insertion point in the current days, and the UI marks it with a line.
  Cards stay in place until the drop, which sends one move.
- **Ideas:** activities without a day live in `ideas`, beside `days`. Activity operations reach them with `IDEAS_ID` where a day ID would be. Day operations never change them.
- **Votes:** `votes` holds one answer per person. An update changes only the people it names, so two votes at the same time both count.
  The server does not check who votes for whom. Like every itinerary edit, it trusts the people on the trip.
- **Dates:** shifting a range without changing its length keeps activities on the same trip-day. Resizing keeps overlapping dates and moves activities from removed days to the first or last remaining day. A stay that moves this way keeps its check-out date.

The reducer applies events in server version order. Edits to different fields combine. For the same field, the later event wins.
A move uses the activity ID even if the source day changes. The reducer ignores edits and deletes for missing activities and moves to missing days.
An activity creation event for a missing day also makes that day. This behavior supports older events.

Numeric midpoint positions determine order. Positions can be equal, and replay must follow server versions. The ordering scheme is not a CRDT.

## Limits

Two open tabs of the same trip share one copy on the device, and the last one to change wins. If both have
unsaved edits and close without internet, the edits of one tab are lost.
Only itinerary edits wait on the device. Expenses, trip details, and members need internet.

## Tests

```sh
pnpm exec vitest run src/features/events src/modules/planner
```

The tests control network timing. To check latency, use a browser against a preview deployment.
