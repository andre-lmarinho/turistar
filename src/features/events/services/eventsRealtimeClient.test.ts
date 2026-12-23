import { beforeEach, describe, expect, it, vi } from "vitest";

import { supabase } from "@/supabase/client";

import { subscribeToEvents } from "./eventsRealtimeClient";

let receive: (payload: { new: unknown }) => void;
let changeStatus: (status: string) => void;
const channel = {
  on: vi.fn((_event: string, _filter: unknown, callback: typeof receive) => {
    receive = callback;
    return channel;
  }),
  subscribe: vi.fn((callback: typeof changeStatus) => {
    changeStatus = callback;
    return channel;
  }),
};
const row = {
  event_id: "e1",
  plan_id: "p1",
  version: 2,
  event_type: "activity.deleted",
  payload: { activityId: "a1" },
  created_at: "2026-09-10T00:00:00Z",
  actor_id: "u1",
};
const onEvent = vi.fn();
const onReady = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  // Only the channel methods that this adapter uses belong to the double.
  vi.spyOn(supabase, "channel").mockReturnValue(channel as never);
  subscribeToEvents("p1", { onEvent, onReady });
});

describe("subscribeToEvents", () => {
  it("listens to one plan and delivers its rows as events", () => {
    expect(channel.on).toHaveBeenCalledWith(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "plan_events", filter: "plan_id=eq.p1" },
      expect.any(Function)
    );
    receive({ new: row });
    expect(onEvent).toHaveBeenCalledExactlyOnceWith({
      id: "e1",
      version: 2,
      type: "activity.deleted",
      payload: { activityId: "a1" },
    });
  });

  it.each([
    { ...row, event_type: "unknown" },
    { ...row, version: -1 },
    { ...row, event_type: "activity.created", payload: { dayId: "d1" } },
  ])("reports a malformed row instead of delivering it: %j", (malformed) => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    receive({ new: malformed });
    expect(onEvent).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledOnce();
  });

  it("asks for a catch-up on each connection only", () => {
    changeStatus("SUBSCRIBED");
    changeStatus("CHANNEL_ERROR");
    changeStatus("TIMED_OUT");
    changeStatus("CLOSED");
    expect(onReady).toHaveBeenCalledTimes(1);
    changeStatus("SUBSCRIBED");
    expect(onReady).toHaveBeenCalledTimes(2);
  });
});
