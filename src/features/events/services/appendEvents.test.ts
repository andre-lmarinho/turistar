import { buildRpcMock, buildTableMock } from "@tests/utils/supabase";
import { describe, expect, it } from "vitest";

import { reduceEvents } from "../lib/eventReducer";
import { EventsRepository } from "../repositories/EventsRepository";
import type { EventInsert, Snapshot } from "../types";

import { appendEvents } from "./appendEvents";

const snapshot: Snapshot = {
  version: 1,
  days: [
    {
      id: "day-1",
      label: "Day 1",
      position: "1024",
      activities: [{ id: "a1", title: "Museum", latitude: 0, longitude: -43.2, position: "1024" }],
    },
  ],
};
const clearPlace: EventInsert = {
  id: "event-2",
  type: "activity.updated",
  payload: { activityId: "a1", patch: { latitude: null, longitude: null } },
};

function setup() {
  const { supabase } = buildTableMock("plan_snapshots", {
    data: { version: snapshot.version, state: { days: snapshot.days } },
    error: null,
  });
  const { rpc } = buildRpcMock("append_plan_events", {
    data: { version: 2, inserted_events: [] },
    error: null,
  });
  Object.assign(supabase, { rpc });
  return { repo: new EventsRepository(supabase), rpc };
}

describe("appendEvents", () => {
  it("stores the snapshot that a replay of the events gives", async () => {
    const { repo, rpc } = setup();

    await appendEvents(repo, "plan-1", 1, [clearPlace]);

    const args = rpc.mock.calls[0][1] as { snapshot_state: unknown };
    expect(args).toMatchObject({ plan_id: "plan-1", base_version: 1, events: [clearPlace] });
    const replayed = JSON.parse(JSON.stringify(reduceEvents(snapshot.days, [clearPlace])));
    expect(args.snapshot_state).toEqual({ days: replayed });
    expect(replayed[0].activities[0]).not.toHaveProperty("latitude");
  });

  it("sends no snapshot from a writer that is behind", async () => {
    const { repo, rpc } = setup();

    await appendEvents(repo, "plan-1", 0, [clearPlace]);

    expect(rpc.mock.calls[0][1]).not.toHaveProperty("snapshot_state");
  });
});
