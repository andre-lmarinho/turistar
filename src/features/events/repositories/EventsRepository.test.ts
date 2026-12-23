import { buildRpcMock, buildTableMock } from "@tests/utils/supabase";
import { describe, expect, it } from "vitest";

import { EventsRepository } from "./EventsRepository";

const payload = { day: { id: "day-1", label: "Day 1", position: "1024", activities: [] } };
const row = { event_id: "event-1", version: 1, event_type: "day.created", payload };
const event = { id: "event-1", type: "day.created", payload } as const;

describe("EventsRepository", () => {
  it("reads the events after a version, in order", async () => {
    const { supabase, chain } = buildTableMock("plan_events", { data: [row], error: null });

    await expect(new EventsRepository(supabase).fetchEvents("plan-1", 3)).resolves.toEqual([
      { ...event, version: 1 },
    ]);
    expect(chain.eq).toHaveBeenCalledWith("plan_id", "plan-1");
    expect(chain.gt).toHaveBeenCalledWith("version", 3);
    expect(chain.order).toHaveBeenCalledWith("version", { ascending: true });
  });

  it("refuses a stored event with a malformed payload", async () => {
    const { supabase } = buildTableMock("plan_events", {
      data: [{ ...row, payload: { noDay: true } }],
      error: null,
    });

    await expect(new EventsRepository(supabase).fetchEvents("plan-1", 0)).rejects.toThrow(/version=1/);
  });

  it("starts a plan without a snapshot at version 0", async () => {
    const { supabase } = buildTableMock("plan_snapshots", { data: null, error: null });

    await expect(new EventsRepository(supabase).fetchSnapshot("plan-1")).resolves.toEqual({
      version: 0,
      days: [],
    });
  });

  it("returns the events that the database accepted", async () => {
    const { supabase } = buildRpcMock("append_plan_events", {
      data: { version: 1, inserted_events: [row] },
      error: null,
    });

    await expect(new EventsRepository(supabase).appendEvents("plan-1", 0, [event])).resolves.toEqual({
      version: 1,
      events: [{ ...event, version: 1 }],
    });
  });

  it("names the operation and the plan when the database fails", async () => {
    const error = new Error("database unavailable");
    const table = buildTableMock("plan_events", { data: null, error });
    const append = buildRpcMock("append_plan_events", { data: null, error });

    await expect(new EventsRepository(table.supabase).fetchEvents("plan-1", 2)).rejects.toThrow(
      /fetchEvents.*planId=plan-1.*sinceVersion=2/
    );
    await expect(new EventsRepository(append.supabase).appendEvents("plan-1", 4, [])).rejects.toThrow(
      /appendEvents.*planId=plan-1.*baseVersion=4/
    );
  });
});
