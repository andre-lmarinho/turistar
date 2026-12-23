import { describe, expect, it } from "vitest";

import type { DayPlan } from "@/features/activity/types";
import type { EventInsert, EventRecord, Snapshot } from "@/features/events/types";
import {
  acknowledgeEvents,
  type CollaborationQueue,
  catchUp,
  projectPendingDays,
} from "./collaborationEngine";

const day: DayPlan = {
  id: "2026-09-10",
  label: "Day 1",
  position: "1024",
  activities: [{ id: "a1", title: "Breakfast", position: "1024" }],
};
const confirmed: Snapshot = { days: [day], version: 1 };

function queue(overrides: Partial<CollaborationQueue> = {}): CollaborationQueue {
  return {
    loaded: true,
    confirmed,
    pending: [],
    received: new Map(),
    ...overrides,
  };
}

function event(version: number): EventRecord {
  return {
    id: `remote-${version}`,
    version,
    type: "activity.updated",
    payload: { activityId: "a1", patch: { description: `note ${version}` } },
  };
}

const pendingEdit: EventInsert = {
  id: "local-1",
  type: "activity.updated",
  payload: { activityId: "a1", patch: { title: "Local" } },
};

describe("acknowledgeEvents", () => {
  it("confirms the next version and removes the matching pending edit", () => {
    // The append response/realtime returns the local insert itself, with its server version.
    const acknowledged: EventRecord = { ...pendingEdit, version: 2 };
    const next = acknowledgeEvents(queue({ pending: [pendingEdit] }), [acknowledged]);

    expect(next.confirmed.version).toBe(2);
    expect(next.pending).toEqual([]);
    expect(next.received.size).toBe(0);
    expect(next.confirmed.days[0].activities[0].title).toBe("Local");
  });

  it("holds an out-of-order event until the gap fills", () => {
    const first = acknowledgeEvents(queue(), [event(3)]);

    expect(first.confirmed.version).toBe(1);
    expect(first.received.get(3)).toBeDefined();

    const second = acknowledgeEvents(first, [event(2)]);

    expect(second.confirmed.version).toBe(3);
    expect(second.received.size).toBe(0);
  });

  it("acknowledges the same event delivered twice exactly once", () => {
    const delivered: EventRecord = { ...pendingEdit, version: 2 };
    const once = acknowledgeEvents(queue({ pending: [pendingEdit] }), [delivered]);
    const twice = acknowledgeEvents(once, [delivered]);

    expect(twice.confirmed.version).toBe(2);
    expect(twice.pending).toEqual([]);
    expect(twice.received.size).toBe(0);
  });

  it("buffers events before the document loads", () => {
    const unloaded = acknowledgeEvents(queue({ loaded: false }), [event(2)]);

    expect(unloaded.confirmed.version).toBe(1);
    expect(unloaded.received.get(2)).toBeDefined();
  });

  it("does not confirm behind the current version again", () => {
    const stale = acknowledgeEvents(queue(), [event(1)]);

    expect(stale.confirmed.version).toBe(1);
    expect(stale.received.size).toBe(0);
  });
});

describe("projectPendingDays", () => {
  it("applies pending edits over confirmed days without mutating them", () => {
    const projected = projectPendingDays(confirmed, [pendingEdit]);

    expect(projected[0].activities[0].title).toBe("Local");
    expect(confirmed.days[0].activities[0].title).toBe("Breakfast");
  });
});

describe("catchUp", () => {
  it("applies the later events and skips the ones that the snapshot contains", () => {
    const latest = catchUp(confirmed, [event(1), event(2), event(3)]);

    expect(latest?.version).toBe(3);
    expect(latest?.days[0].activities[0].description).toBe("note 3");
  });

  it("refuses a history with a missing event", () => {
    expect(catchUp(confirmed, [event(3)])).toBeNull();
    expect(catchUp(confirmed, [event(2), event(4)])).toBeNull();
  });
});
