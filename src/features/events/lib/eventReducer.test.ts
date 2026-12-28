import { describe, expect, it } from "vitest";

import { type DayPlan, IDEAS_ID, type Itinerary } from "@/features/activity/types";

import * as reducer from "../lib/eventReducer";
import type { PlanOperation } from "../types";

/** For the cases that are only about days. */
const applyEvent = (days: DayPlan[], operation: PlanOperation) =>
  reducer.applyEvent({ days, ideas: [] }, operation).days;

const baseDay: DayPlan = {
  id: "day-1",
  label: "Day 1",
  position: "1024",
  activities: [
    { id: "a-1", title: "Breakfast", position: "1024" },
    { id: "a-3", title: "Dinner", position: "3072" },
  ],
};

describe("eventReducer", () => {
  it("inserts created activities at the correct ordered position", () => {
    const createdEvent: PlanOperation = {
      type: "activity.created",
      payload: {
        dayId: "day-1",
        position: "2048",
        activity: {
          id: "a-2",
          title: "Lunch",
          position: "2048",
        },
      },
    };

    const result = applyEvent([baseDay], createdEvent);

    expect(result[0]?.activities.map((activity) => activity.id)).toEqual(["a-1", "a-2", "a-3"]);
  });

  it("inserts created days using numeric ordering", () => {
    const existingDays: DayPlan[] = [
      { id: "day-early", label: "Arrival", position: "512", activities: [] },
      { id: "day-late", label: "Departure", position: "2048", activities: [] },
    ];

    const createdDayEvent: PlanOperation = {
      type: "day.created",
      payload: {
        day: {
          id: "day-mid",
          label: "City tour",
          position: "1024",
          activities: [],
        },
      },
    };

    const result = applyEvent(existingDays, createdDayEvent);

    expect(result.map((day) => day.id)).toEqual(["day-early", "day-mid", "day-late"]);
  });

  it("reorders days numerically when positions have different digit lengths", () => {
    const existingDays: DayPlan[] = [
      { id: "day-a", label: "Arrival", position: "512", activities: [] },
      { id: "day-b", label: "Exploration", position: "1024", activities: [] },
      { id: "day-c", label: "Departure", position: "2048", activities: [] },
    ];

    const reorderEvent: PlanOperation = {
      type: "day.reordered",
      payload: {
        dayId: "day-b",
        position: "64",
      },
    };

    const result = applyEvent(existingDays, reorderEvent);

    expect(result.map((day) => day.id)).toEqual(["day-b", "day-a", "day-c"]);
  });
});

it("replays a history without mutating the input, even when a move names a stale source", () => {
  const original = structuredClone(baseDay);
  const operations: PlanOperation[] = [
    {
      type: "day.created",
      payload: { day: { id: "day-2", label: "Day 2", position: "2048", activities: [] } },
    },
    { type: "activity.updated", payload: { activityId: "a-1", patch: { description: "Local note" } } },
    {
      type: "activity.moved",
      payload: { activityId: "a-1", fromDayId: "day-1", toDayId: "day-2", position: "1024" },
    },
    // A concurrent move has made the recorded source stale.
    {
      type: "activity.moved",
      payload: { activityId: "a-1", fromDayId: "day-1", toDayId: "day-1", position: "4096" },
    },
    { type: "activity.deleted", payload: { activityId: "a-3" } },
  ];
  const { days } = reducer.reduceEvents({ days: [baseDay], ideas: [] }, operations);
  expect(days[0].activities).toHaveLength(1);
  expect(days[0].activities[0]).toMatchObject({ id: "a-1", description: "Local note" });
  expect(days[1].activities).toEqual([]);
  expect(baseDay).toEqual(original);
});

it("clears coordinates through JSON-safe patches without erasing unrelated fields", () => {
  const located = { ...baseDay, activities: [{ ...baseDay.activities[0], latitude: 12, longitude: 34 }] };
  const operation: PlanOperation = {
    type: "activity.updated",
    payload: { activityId: "a-1", patch: { address: "New address", latitude: null, longitude: null } },
  };
  const serialized: PlanOperation = JSON.parse(JSON.stringify(operation));
  const updated = applyEvent([located], serialized)[0].activities[0];
  expect(updated.latitude).toBeUndefined();
  expect(updated.longitude).toBeUndefined();
  expect(updated.title).toBe("Breakfast");
  expect(updated.address).toBe("New address");
});

it("does not recreate an activity or remove it from its source when a move target is missing", () => {
  const operation: PlanOperation = {
    type: "activity.moved",
    payload: { activityId: "a-1", fromDayId: "day-1", toDayId: "deleted-day", position: "1024" },
  };
  expect(applyEvent([baseDay], operation)).toEqual([baseDay]);
  expect(applyEvent([], operation)).toEqual([]);
});

describe("ideas", () => {
  const run = (itinerary: Itinerary, ...operations: PlanOperation[]) =>
    reducer.reduceEvents(itinerary, operations);
  const start: Itinerary = { days: [baseDay], ideas: [{ id: "i-1", title: "Museum", position: "1024" }] };
  const titles = ({ days, ideas }: Itinerary) =>
    [ideas, days[0].activities].map((list) => list.map((a) => a.id));
  const move = (activityId: string, toDayId: string, position: string): PlanOperation => ({
    type: "activity.moved",
    payload: { activityId, fromDayId: "anywhere", toDayId, position },
  });

  it("adds, edits and deletes an idea without touching the days", () => {
    const added = run(
      start,
      {
        type: "activity.created",
        payload: { dayId: IDEAS_ID, activity: { id: "i-2", title: " Park " }, position: "512" },
      },
      { type: "activity.updated", payload: { activityId: "i-2", patch: { budget: 20 } } }
    );
    expect(titles(added)).toEqual([
      ["i-2", "i-1"],
      ["a-1", "a-3"],
    ]);
    expect(added.ideas[0]).toMatchObject({ title: "Park", budget: 20 });
    expect(run(added, { type: "activity.deleted", payload: { activityId: "i-2" } }).ideas).toEqual(
      start.ideas
    );
  });

  it("gives an idea a day at the chosen place, and takes it back", () => {
    const planned = run(start, move("i-1", "day-1", "2048"));
    expect(titles(planned)).toEqual([[], ["a-1", "i-1", "a-3"]]);
    expect(titles(run(planned, move("i-1", IDEAS_ID, "1024")))).toEqual([["i-1"], ["a-1", "a-3"]]);
    expect(start.ideas).toHaveLength(1);
  });

  it("keeps the ideas when the days change", () => {
    const changed = run(
      start,
      { type: "day.created", payload: { day: { id: "day-2", label: "", position: "2048", activities: [] } } },
      { type: "day.reordered", payload: { dayId: "day-2", position: "1" } },
      { type: "day.updated", payload: { dayId: "day-2", patch: { label: "Two" } } },
      { type: "day.removed", payload: { dayId: "day-1", moveRemainingTo: "day-2" } }
    );
    expect(changed.days.map(({ id }) => id)).toEqual(["day-2"]);
    expect(changed.ideas).toEqual(start.ideas);
  });
});

describe("votes", () => {
  const vote = (userId: string, wants: boolean): PlanOperation => ({
    type: "activity.updated",
    payload: { activityId: "park", patch: { votes: { [userId]: wants } } },
  });
  const itinerary: Itinerary = { days: [baseDay], ideas: [{ id: "park", title: "Park" }] };

  it("keeps the votes of other people, also when the idea gets a day", () => {
    const voted = [vote("ana", true), vote("bia", true), vote("ana", false)].reduce(
      reducer.applyEvent,
      itinerary
    );
    expect(voted.ideas[0].votes).toEqual({ ana: false, bia: true });

    const { days, ideas } = reducer.applyEvent(voted, {
      type: "activity.moved",
      payload: { activityId: "park", fromDayId: IDEAS_ID, toDayId: "day-1", position: "4096" },
    });
    expect(ideas).toEqual([]);
    expect(days[0].activities.at(-1)).toMatchObject({ id: "park", votes: { ana: false, bia: true } });
  });

  it("does not change the votes with another edit", () => {
    const voted = reducer.applyEvent(itinerary, vote("ana", true));
    const renamed = reducer.applyEvent(voted, {
      type: "activity.updated",
      payload: { activityId: "park", patch: { title: "Garden" } },
    });
    expect(renamed.ideas[0]).toMatchObject({ title: "Garden", votes: { ana: true } });
  });
});

it("keeps an activity for a day that someone removed as an idea", () => {
  const { days, ideas } = reducer.applyEvent(
    { days: [baseDay], ideas: [] },
    {
      type: "activity.created",
      payload: { dayId: "removed-day", activity: { id: "late", title: "Lunch" }, position: "1024" },
    }
  );
  expect(days).toEqual([baseDay]);
  expect(ideas).toMatchObject([{ id: "late", title: "Lunch" }]);
});
