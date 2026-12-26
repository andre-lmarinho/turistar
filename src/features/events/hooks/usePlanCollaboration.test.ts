import { act, renderHook, waitFor } from "@testing-library/react";
import { mockTRPC } from "@tests/utils/trpc";
import { vi } from "vitest";

import { formatDay } from "@/features/activity/lib/dayOperations";
import type { DayPlan } from "@/features/activity/types";
import type { EventInsert, EventRecord, PlanOperation, Snapshot } from "@/features/events/types";
import { type OpenedPlan, usePlanCollaboration } from "./usePlanCollaboration";

type AppendInput = { planId: string; baseVersion: number; events: EventInsert[] };
type AppendResult = { version: number; events: EventRecord[] };
const mocks = vi.hoisted(() => {
  const fetchSnapshot = vi.fn<(input: { planId: string }) => Promise<Snapshot>>();
  const fetchEvents = vi.fn<(input: { planId: string; sinceVersion: number }) => Promise<EventRecord[]>>();
  const appendEvents = vi.fn<(input: AppendInput) => Promise<AppendResult>>();
  const subscribe =
    vi.fn<
      (
        planId: string,
        subscription: { onEvent: (event: EventRecord) => void; onReady: () => void }
      ) => { unsubscribe: () => void }
    >();
  return {
    fetchSnapshot,
    fetchEvents,
    appendEvents,
    subscribe,
  };
});
vi.mock("@/features/events/services/eventsRealtimeClient", () => ({ subscribeToEvents: mocks.subscribe }));

const day: DayPlan = {
  id: "2026-09-10",
  label: "Day 1",
  position: "1024",
  activities: [{ id: "a1", title: "Breakfast", position: "1024" }],
};
const snapshot = (version = 1, days = [day]): Snapshot => ({ version, days, ideas: [] });
const update = (title: string): PlanOperation[] => [
  { type: "activity.updated", payload: { activityId: "a1", patch: { title } } },
];
function stored(input: AppendInput): AppendResult {
  return {
    version: input.baseVersion + input.events.length,
    events: input.events.map((event, index) => ({
      ...event,
      version: input.baseVersion + index + 1,
    })),
  };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const remote: EventRecord = {
  id: "remote-1",
  version: 2,
  type: "activity.updated",
  payload: { activityId: "a1", patch: { description: "Remote note" } },
};
function emit(event: EventRecord) {
  act(() => mocks.subscribe.mock.calls.at(-1)?.[1].onEvent(event));
}
function opened(days = [day], version = 1): OpenedPlan {
  return {
    planId: "p1",
    viewerUserId: "me",
    initialItinerary: { days, ideas: [], version },
    loadedAt: "2026-09-10T12:00:00.000Z",
  };
}
async function loaded() {
  const hook = renderHook(() => usePlanCollaboration(opened()));
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook;
}

beforeEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
  mocks.fetchSnapshot.mockReset().mockResolvedValue(snapshot());
  mocks.fetchEvents.mockReset().mockResolvedValue([]);
  mocks.appendEvents.mockReset().mockImplementation(async (input) => stored(input));
  mocks.subscribe.mockReset().mockReturnValue({ unsubscribe: vi.fn() });
  mockTRPC({
    "viewer.events.snapshot": mocks.fetchSnapshot,
    "viewer.events.list": mocks.fetchEvents,
    "viewer.events.append": mocks.appendEvents,
  });
});

describe("usePlanCollaboration", () => {
  test("renders edits immediately while append waits and confirms them after it", async () => {
    const response = deferred<AppendResult>();
    mocks.appendEvents.mockReturnValue(response.promise);
    const { result } = await loaded();
    act(() => result.current.dispatch(() => update("Local title")));
    expect(result.current.days[0].activities[0].title).toBe("Local title");
    expect(result.current.hasPendingChanges).toBe(true);
    await waitFor(() => expect(mocks.appendEvents).toHaveBeenCalledTimes(1));
    expect(result.current.isPending).toBe(true);
    await act(async () => response.resolve(stored(mocks.appendEvents.mock.calls[0][0])));
    await waitFor(() => expect(result.current.hasPendingChanges).toBe(false));
  });

  test("serializes requests while preserving a second edit when the first is acknowledged", async () => {
    const first = deferred<AppendResult>();
    const second = deferred<AppendResult>();
    mocks.appendEvents.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { result } = await loaded();
    act(() => result.current.dispatch(() => update("First")));
    await waitFor(() => expect(mocks.appendEvents).toHaveBeenCalledTimes(1));
    act(() => result.current.dispatch(({ days }) => update(`${days[0].activities[0].title} then second`)));
    expect(result.current.days[0].activities[0].title).toBe("First then second");
    expect(mocks.appendEvents).toHaveBeenCalledTimes(1);
    await act(async () => first.resolve(stored(mocks.appendEvents.mock.calls[0][0])));
    await waitFor(() => expect(mocks.appendEvents).toHaveBeenCalledTimes(2));
    expect(result.current.days[0].activities[0].title).toBe("First then second");
    expect(mocks.appendEvents.mock.calls[1][0].baseVersion).toBe(2);
    await act(async () => second.resolve(stored(mocks.appendEvents.mock.calls[1][0])));
    await waitFor(() => expect(result.current.hasPendingChanges).toBe(false));
  });

  test.each([true, false])(
    "deduplicates realtime and HTTP acknowledgements (realtime first: %s)",
    async (realtimeFirst) => {
      const response = deferred<AppendResult>();
      mocks.appendEvents.mockReturnValue(response.promise);
      const { result } = await loaded();
      act(() => result.current.dispatch(() => update("Local")));
      await waitFor(() => expect(mocks.appendEvents).toHaveBeenCalledTimes(1));
      const accepted = stored(mocks.appendEvents.mock.calls[0][0]);
      if (realtimeFirst) emit(accepted.events[0]);
      await act(async () => response.resolve(accepted));
      if (!realtimeFirst) emit(accepted.events[0]);
      emit(accepted.events[0]);
      await waitFor(() => expect(result.current.hasPendingChanges).toBe(false));
      expect(result.current.days[0].activities[0].title).toBe("Local");
      expect(mocks.appendEvents).toHaveBeenCalledTimes(1);
    }
  );

  test("keeps remote fields and pending local edits across a version conflict", async () => {
    const response = deferred<AppendResult>();
    mocks.appendEvents.mockReturnValueOnce(response.promise);
    const { result } = await loaded();
    act(() => result.current.dispatch(() => update("Local")));
    await waitFor(() => expect(mocks.appendEvents).toHaveBeenCalledTimes(1));
    emit(remote);
    expect(result.current.days[0].activities[0]).toMatchObject({
      title: "Local",
      description: "Remote note",
    });
    mocks.fetchEvents.mockResolvedValue([remote]);
    await act(async () => response.resolve({ version: 2, events: [] }));
    await waitFor(() => expect(result.current.hasPendingChanges).toBe(false));
    expect(mocks.appendEvents).toHaveBeenCalledTimes(2);
    expect(mocks.appendEvents.mock.calls[1][0].baseVersion).toBe(2);
    expect(result.current.days[0].activities[0]).toMatchObject({
      title: "Local",
      description: "Remote note",
    });
  });

  test("retains failed edits and retries the same IDs only after explicit retry", async () => {
    mocks.appendEvents.mockRejectedValueOnce(new Error("Network unavailable"));
    const { result } = await loaded();
    act(() => result.current.dispatch(() => update("Keep me")));
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.days[0].activities[0].title).toBe("Keep me");
    expect(result.current.hasPendingChanges).toBe(true);
    expect(mocks.appendEvents).toHaveBeenCalledTimes(1);
    const sent = mocks.appendEvents.mock.calls[0][0].events;
    await act(async () => result.current.retryPending());
    await waitFor(() => expect(result.current.hasPendingChanges).toBe(false));
    expect(mocks.appendEvents.mock.calls[1][0].events).toEqual(sent);
    expect(mocks.fetchEvents.mock.calls.at(-1)?.[0].sinceVersion).toBe(1);
  });

  test("acknowledges a committed batch after a lost response without sending it twice", async () => {
    mocks.appendEvents.mockRejectedValueOnce(new Error("Response lost"));
    const { result } = await loaded();
    act(() => result.current.dispatch(() => update("Already saved")));
    await waitFor(() => expect(result.current.error).toBeTruthy());
    const accepted = stored(mocks.appendEvents.mock.calls[0][0]);
    mocks.fetchEvents.mockResolvedValue(accepted.events);
    await act(async () => result.current.retryPending());
    expect(result.current.hasPendingChanges).toBe(false);
    expect(result.current.days[0].activities[0].title).toBe("Already saved");
    expect(mocks.appendEvents).toHaveBeenCalledTimes(1);
  });

  test("keeps early edits visible while initial loading and rebases them onto remote data", async () => {
    const initial = deferred<Snapshot>();
    const response = deferred<AppendResult>();
    mocks.fetchSnapshot.mockReturnValue(initial.promise);
    mocks.appendEvents.mockReturnValue(response.promise);
    const { result } = renderHook(() => usePlanCollaboration(opened()));
    act(() => result.current.dispatch(() => update("Early edit")));
    expect(result.current.days[0].activities[0].title).toBe("Early edit");
    expect(mocks.appendEvents).not.toHaveBeenCalled();
    await act(async () =>
      initial.resolve(
        snapshot(1, [{ ...day, activities: [{ ...day.activities[0], description: "Remote note" }] }])
      )
    );
    await waitFor(() => expect(mocks.appendEvents).toHaveBeenCalledTimes(1));
    expect(result.current.days[0].activities[0]).toMatchObject({
      title: "Early edit",
      description: "Remote note",
    });
    await act(async () => response.resolve(stored(mocks.appendEvents.mock.calls[0][0])));
  });

  test("persists every seeded day on the first mutation of an empty plan", async () => {
    const seeds = [
      { ...day, activities: [] },
      { id: "2026-09-11", label: "Day 2", position: "2048", activities: [] },
    ];
    mocks.fetchSnapshot.mockResolvedValue(snapshot(0, []));
    const { result } = renderHook(() => usePlanCollaboration(opened(seeds)));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    act(() =>
      result.current.dispatch(() => [
        {
          type: "activity.created",
          payload: {
            dayId: day.id,
            activity: day.activities[0],
            position: "1024",
          },
        },
      ])
    );
    await waitFor(() => expect(result.current.hasPendingChanges).toBe(false));
    const events = mocks.appendEvents.mock.calls[0][0].events;
    expect(events.filter((event) => event.type === "day.created").map((event) => event.payload.day)).toEqual(
      seeds
    );
    expect(events.at(-1)?.type).toBe("activity.created");
    expect(result.current.days.map(({ id, label }) => ({ id, label }))).toEqual(
      seeds.map(({ id, label }) => ({ id, label }))
    );
  });

  test("catches up missed events after realtime subscribes or reconnects", async () => {
    const { result } = await loaded();
    mocks.fetchEvents.mockResolvedValue([remote]);
    act(() => mocks.subscribe.mock.calls.at(-1)?.[1].onReady());
    await waitFor(() => expect(result.current.days[0].activities[0].description).toBe("Remote note"));
  });

  test("catches changes missed when subscription becomes ready during initial loading", async () => {
    const initialEvents = deferred<EventRecord[]>();
    mocks.fetchEvents.mockReturnValueOnce(initialEvents.promise).mockResolvedValue([remote]);
    const { result } = renderHook(() => usePlanCollaboration(opened()));
    await waitFor(() => expect(mocks.fetchEvents).toHaveBeenCalledTimes(1));
    act(() => mocks.subscribe.mock.calls.at(-1)?.[1].onReady());
    await act(async () => initialEvents.resolve([]));
    await waitFor(() => expect(result.current.days[0].activities[0].description).toBe("Remote note"));
  });

  test("does not let an old catch-up response erase newer realtime state", async () => {
    const catchup = deferred<EventRecord[]>();
    const { result } = await loaded();
    mocks.fetchEvents.mockReturnValueOnce(catchup.promise);
    act(() => mocks.subscribe.mock.calls.at(-1)?.[1].onReady());
    await waitFor(() => expect(mocks.fetchEvents).toHaveBeenCalledTimes(2));
    emit(remote);
    await act(async () => catchup.resolve([]));
    expect(result.current.days[0].activities[0].description).toBe("Remote note");
  });

  test("discards failed pending changes after refreshing the confirmed document", async () => {
    mocks.appendEvents.mockRejectedValueOnce(new Error("Rejected"));
    const { result } = await loaded();
    act(() => result.current.dispatch(() => update("Discard me")));
    await waitFor(() => expect(result.current.error).toBeTruthy());
    mocks.fetchEvents.mockResolvedValue([remote]);
    await act(async () => {
      await result.current.discardPending();
    });
    await waitFor(() => expect(result.current.hasPendingChanges).toBe(false));
    expect(result.current.days[0].activities[0]).toMatchObject({
      title: "Breakfast",
      description: "Remote note",
    });
  });
});

it("allows retry after initial loading fails and keeps edits queued in the meantime", async () => {
  mocks.fetchSnapshot.mockRejectedValueOnce(new Error("Offline"));
  const { result } = renderHook(() => usePlanCollaboration(opened()));
  await waitFor(() => expect(result.current.error).toBeTruthy());
  expect(result.current.isLoading).toBe(false);
  act(() => result.current.dispatch(() => update("Early offline edit")));
  expect(result.current.days[0].activities[0].title).toBe("Early offline edit");
  expect(mocks.appendEvents).not.toHaveBeenCalled();
  await act(async () => result.current.retryPending());
  await waitFor(() => expect(result.current.hasPendingChanges).toBe(false));
  expect(result.current.error).toBeNull();
});

it("resumes queued edits automatically when realtime fills a version gap", async () => {
  const { result } = await loaded();
  const later = { ...remote, id: "remote-3", version: 3 };
  emit(later);
  await waitFor(() => expect(result.current.error).toBeTruthy());
  act(() => result.current.dispatch(() => update("Queued during gap")));
  expect(mocks.appendEvents).not.toHaveBeenCalled();

  emit(remote);
  await waitFor(() => expect(result.current.hasPendingChanges).toBe(false));
  expect(result.current.error).toBeNull();
  expect(mocks.appendEvents).toHaveBeenCalledTimes(1);
  expect(mocks.appendEvents.mock.calls[0][0].baseVersion).toBe(3);
  expect(result.current.days[0].activities[0]).toMatchObject({
    title: "Queued during gap",
    description: "Remote note",
  });
});

it("does not clear an append failure when an unrelated realtime gap resolves", async () => {
  const failure = new Error("Append response lost");
  mocks.appendEvents.mockRejectedValueOnce(failure);
  const { result } = await loaded();
  act(() => result.current.dispatch(() => update("Uncertain write")));
  await waitFor(() => expect(result.current.error).toHaveProperty("cause", failure));

  emit({ ...remote, id: "remote-3", version: 3 });
  await waitFor(() => expect(mocks.fetchEvents).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  emit(remote);

  expect(result.current.error).toHaveProperty("cause", failure);
  expect(result.current.hasPendingChanges).toBe(true);
  expect(mocks.appendEvents).toHaveBeenCalledTimes(1);
});

it("adopts a restored trip that has a newer version and no history", async () => {
  const { result } = await loaded();
  const restored = {
    ...day,
    activities: [{ ...day.activities[0], title: "Restored", description: "Original" }],
  };
  mocks.fetchSnapshot.mockResolvedValue(snapshot(9, [restored]));
  mocks.fetchEvents.mockResolvedValue([]);
  mocks.appendEvents
    .mockResolvedValueOnce({ version: 9, events: [] })
    .mockImplementationOnce(async (input) => stored(input));

  act(() => void result.current.dispatch(() => update("Mine")));

  await waitFor(() => expect(result.current.hasPendingChanges).toBe(false));
  expect(result.current.error).toBeNull();
  expect(result.current.days[0].activities[0]).toMatchObject({ title: "Mine", description: "Original" });
});

it("ignores empty intents", async () => {
  const { result } = await loaded();
  expect(result.current.dispatch(() => [])).toBe(false);
  expect(mocks.appendEvents).not.toHaveBeenCalled();
  expect(result.current.hasPendingChanges).toBe(false);
});

it("unsubscribes on unmount", async () => {
  const { result, unmount } = await loaded();
  const channel = mocks.subscribe.mock.results[0].value;
  unmount();
  expect(channel.unsubscribe).toHaveBeenCalledOnce();
  expect(result.current.dispatch(() => update("After unmount"))).toBe(false);
  expect(mocks.appendEvents).not.toHaveBeenCalled();
});

it("stops retrying an unconfirmed response that makes no progress", async () => {
  mocks.appendEvents.mockResolvedValue({ version: 1, events: [] });
  const { result } = await loaded();
  act(() => result.current.dispatch(() => update("Keep unsaved")));
  await waitFor(() => expect(result.current.error).toEqual(expect.any(Error)));
  expect(result.current.days[0].activities[0].title).toBe("Keep unsaved");
  expect(result.current.hasPendingChanges).toBe(true);
  expect(mocks.appendEvents).toHaveBeenCalledTimes(1);
});

it("keeps queued edits when fetched history contains a missing version", async () => {
  mocks.fetchEvents.mockResolvedValue([{ ...remote, version: 3 }]);
  const { result } = renderHook(() => usePlanCollaboration(opened()));
  act(() => result.current.dispatch(() => update("Keep draft")));
  await waitFor(() =>
    expect(result.current.error).toEqual(
      expect.objectContaining({
        message: "Unable to synchronize planner: planId=p1, missing events after version=1",
      })
    )
  );
  expect(result.current.days[0].activities[0].title).toBe("Keep draft");
  expect(mocks.appendEvents).not.toHaveBeenCalled();
  mocks.fetchEvents.mockResolvedValue([remote]);
  await act(async () => result.current.retryPending());
  expect(result.current.hasPendingChanges).toBe(false);
  expect(result.current.error).toBeNull();
});

describe("the copy on this device", () => {
  const today = formatDay(new Date()).id;
  const tripToday = [{ ...day, id: today }];
  const copies = () => Object.keys(window.localStorage);

  it("brings back an edit that was not saved, and saves it once", async () => {
    mocks.appendEvents.mockRejectedValueOnce(new Error("Network unavailable"));
    const first = await loaded();
    act(() => void first.result.current.dispatch(() => update("Keep me")));
    await waitFor(() => expect(first.result.current.error).toBeTruthy());
    const [sent] = mocks.appendEvents.mock.calls[0][0].events;
    first.unmount();

    const { result } = await loaded();
    await waitFor(() => expect(result.current.hasPendingChanges).toBe(false));
    expect(mocks.appendEvents).toHaveBeenCalledTimes(2);
    expect(mocks.appendEvents.mock.calls[1][0].events).toEqual([sent]);
    expect(result.current.days[0].activities[0].title).toBe("Keep me");
    expect(copies()).toEqual([]);
  });

  it("does not send again an edit that the server saved without answering", async () => {
    mocks.appendEvents.mockRejectedValueOnce(new Error("Response lost"));
    const first = await loaded();
    act(() => void first.result.current.dispatch(() => update("Already saved")));
    await waitFor(() => expect(first.result.current.error).toBeTruthy());
    first.unmount();

    const accepted = stored(mocks.appendEvents.mock.calls[0][0]);
    const saved = [{ ...day, activities: [{ ...day.activities[0], title: "Already saved" }] }];
    mocks.fetchSnapshot.mockResolvedValue(snapshot(2, saved));
    mocks.fetchEvents.mockImplementation(async ({ sinceVersion }) =>
      accepted.events.filter(({ version }) => version > sinceVersion)
    );
    const { result } = renderHook(() => usePlanCollaboration(opened(saved, 2)));
    await waitFor(() => expect(result.current.hasPendingChanges).toBe(false));
    expect(mocks.appendEvents).toHaveBeenCalledTimes(1);
  });

  it("does not create the days of a new plan twice", async () => {
    mocks.fetchSnapshot.mockResolvedValue(snapshot(0, []));
    mocks.appendEvents.mockRejectedValueOnce(new Error("Network unavailable"));
    const first = renderHook(() => usePlanCollaboration(opened([day], 0)));
    await waitFor(() => expect(first.result.current.isLoading).toBe(false));
    act(() => void first.result.current.dispatch(() => update("First edit")));
    await waitFor(() => expect(first.result.current.error).toBeTruthy());
    first.unmount();

    const { result } = renderHook(() => usePlanCollaboration(opened([day], 0)));
    await waitFor(() => expect(result.current.hasPendingChanges).toBe(false));
    const types = mocks.appendEvents.mock.calls[1][0].events.map(({ type }) => type);
    expect(types).toEqual(["day.created", "activity.updated"]);
  });

  it("shows a trip in progress as this device last saw it when the page is older", async () => {
    mocks.fetchSnapshot.mockResolvedValue(snapshot(1, tripToday));
    const first = renderHook(() => usePlanCollaboration(opened(tripToday)));
    await waitFor(() => expect(first.result.current.isLoading).toBe(false));
    emit(remote);
    const { syncedAt } = first.result.current;
    first.unmount();

    mocks.fetchSnapshot.mockRejectedValue(new Error("Offline"));
    const { result } = renderHook(() => usePlanCollaboration(opened(tripToday)));
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.days[0].activities[0].description).toBe("Remote note");
    expect(result.current.syncedAt).toBe(syncedAt);
  });

  it("prefers a page that is newer than the copy", async () => {
    mocks.fetchSnapshot.mockResolvedValue(snapshot(1, tripToday));
    const first = renderHook(() => usePlanCollaboration(opened(tripToday)));
    await waitFor(() => expect(first.result.current.isLoading).toBe(false));
    first.unmount();

    mocks.fetchSnapshot.mockRejectedValue(new Error("Offline"));
    const newer = [{ ...tripToday[0], activities: [{ id: "a1", title: "Dinner" }] }];
    const { result } = renderHook(() => usePlanCollaboration(opened(newer, 5)));
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.days[0].activities[0].title).toBe("Dinner");
  });

  it("keeps no copy of a saved trip on other dates, and ignores a copy it cannot read", async () => {
    window.localStorage.setItem("turistar.trip.p1.me", "{broken");
    const { result } = await loaded();
    expect(result.current.days[0].activities[0].title).toBe("Breakfast");
    expect(copies()).toEqual([]);
  });

  it("saves the waiting edits when the connection returns", async () => {
    mocks.appendEvents.mockRejectedValueOnce(new Error("Failed to fetch"));
    const { result } = await loaded();
    act(() => void result.current.dispatch(() => update("On the train")));
    await waitFor(() => expect(result.current.error).toBeTruthy());
    act(() => void window.dispatchEvent(new Event("online")));
    await waitFor(() => expect(result.current.hasPendingChanges).toBe(false));
    expect(result.current.error).toBeNull();
  });
});
