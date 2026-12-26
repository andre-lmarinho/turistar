import { describe, expect, it } from "vitest";
import type { DayPlan, Itinerary } from "@/features/activity/types";
import type { PlanOperation } from "../types";
import * as reducer from "./eventReducer";
import {
  changeDateRangeOperations,
  moveActivitiesOperations,
  moveActivityOperation,
  undoMovesOperations,
} from "./planOperations";

const applyEvent = (current: DayPlan[], operation: PlanOperation) =>
  reducer.applyEvent({ days: current, ideas: [] }, operation).days;

const days: DayPlan[] = [
  {
    id: "2025-01-10",
    label: "First",
    position: "1024",
    activities: [
      { id: "a", title: "A", position: "1024" },
      { id: "b", title: "B", position: "2048" },
    ],
  },
  {
    id: "2025-01-11",
    label: "Second",
    position: "2048",
    activities: [{ id: "c", title: "C", position: "1024" }],
  },
];

describe("plan intentions", () => {
  it("moves within and across days through the reducer without mutating the source", () => {
    const reordered = moveActivityOperation(days, "a", { toDayId: days[0].id }).reduce(applyEvent, days);
    expect(reordered[0].activities.map((a) => a.id)).toEqual(["b", "a"]);
    const moved = moveActivityOperation(reordered, "a", {
      toDayId: days[1].id,
      beforeActivityId: "c",
    }).reduce(applyEvent, reordered);
    expect(moved[1].activities.map((a) => a.id)).toEqual(["a", "c"]);
    expect(days[0].activities.map((a) => a.id)).toEqual(["a", "b"]);
  });
  it("ignores deleted activity and destination", () => {
    expect(moveActivityOperation(days, "missing", { toDayId: days[0].id })).toEqual([]);
    expect(moveActivityOperation(days, "a", { toDayId: "missing" })).toEqual([]);
  });
  it("shifts overlapping equal-length ranges while keeping the itinerary by trip-day", () => {
    const shifted = changeDateRangeOperations(days, [new Date(2025, 0, 11), new Date(2025, 0, 12)]).reduce(
      applyEvent,
      days
    );
    expect(shifted.map((day) => [day.id, day.activities.map((a) => a.id)])).toEqual([
      ["2025-01-11", ["a", "b"]],
      ["2025-01-12", ["c"]],
    ]);
  });
  it("shrinks ranges without losing activities from removed days", () => {
    const resized = changeDateRangeOperations(days, [new Date(2025, 0, 11)]).reduce(applyEvent, days);
    expect(resized[0].activities.map((a) => a.id)).toEqual(["a", "b", "c"]);
  });
  it("preserves activities added to a removed day while a date change was waiting to sync", () => {
    const changes = changeDateRangeOperations(days, [new Date(2025, 0, 11)]);
    const concurrent = applyEvent(days, {
      type: "activity.created",
      payload: { dayId: days[0].id, activity: { id: "new", title: "Lunch" }, position: "3072" },
    });
    const result = changes.reduce(applyEvent, concurrent);
    expect(result).toHaveLength(1);
    expect(result[0].activities.map((activity) => activity.id)).toEqual(["a", "b", "c", "new"]);
  });
});

describe("date range transitions", () => {
  it("preserves activities when dates match", () => {
    const currentDays: DayPlan[] = [
      {
        id: "2024-01-01",
        label: "Day 1",
        position: "a0",
        activities: [{ id: "a1", title: "Activity 1", description: "", duration: 60 }],
      },
    ];
    const tripDates = [new Date("2024-01-01")];

    const result = changeDateRangeOperations(currentDays, tripDates).reduce(applyEvent, currentDays);

    expect(result[0].activities).toHaveLength(1);
    expect(result[0].activities[0].id).toBe("a1");
  });

  it("creates new days with empty activities", () => {
    const currentDays: DayPlan[] = [];
    const tripDates = [new Date("2024-01-01"), new Date("2024-01-02")];

    const result = changeDateRangeOperations(currentDays, tripDates).reduce(applyEvent, currentDays);

    expect(result).toHaveLength(2);
    expect(result[0].activities).toEqual([]);
    expect(result[1].activities).toEqual([]);
  });

  it("moves the activities of days removed from the end to the last day that is left", () => {
    const result = changeDateRangeOperations(days, [new Date(2025, 0, 10)]).reduce(applyEvent, days);

    expect(result.map((day) => [day.id, day.activities.map((a) => a.id)])).toEqual([
      ["2025-01-10", ["a", "b", "c"]],
    ]);
  });

  it("handles expansion from 2 to 4 days", () => {
    const currentDays: DayPlan[] = [
      {
        id: "2024-01-01",
        label: "Day 1",
        position: "a0",
        activities: [{ id: "a1", title: "Activity 1", description: "", duration: 60 }],
      },
      {
        id: "2024-01-02",
        label: "Day 2",
        position: "a1",
        activities: [{ id: "a2", title: "Activity 2", description: "", duration: 60 }],
      },
    ];
    const tripDates = [
      new Date("2024-01-01"),
      new Date("2024-01-02"),
      new Date("2024-01-03"),
      new Date("2024-01-04"),
    ];

    const result = changeDateRangeOperations(currentDays, tripDates).reduce(applyEvent, currentDays);

    expect(result).toHaveLength(4);
    expect(result[0].activities).toHaveLength(1);
    expect(result[1].activities).toHaveLength(1);
    expect(result[2].activities).toEqual([]);
    expect(result[3].activities).toEqual([]);
  });
});

it("avoids queuing moves that leave the activity in the same position", () => {
  expect(moveActivityOperation(days, "a", { toDayId: days[0].id, beforeActivityId: "a" })).toEqual([]);
  expect(moveActivityOperation(days, "a", { toDayId: days[0].id, beforeActivityId: "b" })).toEqual([]);
  expect(moveActivityOperation(days, "b", { toDayId: days[0].id })).toEqual([]);
});

describe("several moves at once", () => {
  const before: Itinerary = {
    days,
    ideas: [
      { id: "x", title: "X", position: "1024" },
      { id: "y", title: "Y", position: "2048" },
      { id: "z", title: "Z", position: "3072" },
    ],
  };
  const moves = [
    { activityId: "z", toDayId: days[1].id, beforeActivityId: "c" },
    { activityId: "x", toDayId: days[1].id, beforeActivityId: "z" },
  ];
  const idsOf = ({ days, ideas }: Itinerary) =>
    [ideas, ...days.map(({ activities }) => activities)].map((list) => list.map(({ id }) => id));
  const planned = moveActivitiesOperations(before, moves).reduce(reducer.applyEvent, before);

  it("lets a move point to an activity that moved just before it", () => {
    expect(idsOf(planned)).toEqual([["y"], ["a", "b"], ["x", "z", "c"]]);
  });

  it("puts everything back in its place", () => {
    const undone = undoMovesOperations(before, moves, planned).reduce(reducer.applyEvent, planned);
    expect(idsOf(undone)).toEqual(idsOf(before));
  });

  it("leaves alone what another person moved or deleted meanwhile", () => {
    const changed = [
      ...moveActivityOperation(planned.days, "x", { toDayId: days[0].id }),
      { type: "activity.deleted" as const, payload: { activityId: "z" } },
    ].reduce(reducer.applyEvent, planned);
    expect(undoMovesOperations(before, moves, changed)).toEqual([]);
  });
});

describe("a stay when the trip dates change", () => {
  const trip: DayPlan[] = ["2025-01-10", "2025-01-11", "2025-01-12", "2025-01-13"].map((id, index) => ({
    id,
    label: id,
    position: String((index + 1) * 1024),
    activities: index === 0 ? [{ id: "hotel", title: "Hotel", position: "1024", nights: 2 }] : [],
  }));
  const datesOf = (first: number, last: number) =>
    Array.from({ length: last - first + 1 }, (_, index) => new Date(2025, 0, first + index));
  const stayAfter = (dates: Date[]) =>
    changeDateRangeOperations(trip, dates)
      .reduce(applyEvent, trip)
      .flatMap(({ id, activities }) => activities.map(({ nights }) => ({ checkIn: id, nights })));

  it("moves with a trip that starts later", () => {
    expect(stayAfter(datesOf(20, 23))).toEqual([{ checkIn: "2025-01-20", nights: 2 }]);
  });
  it("keeps its check-out when the first day leaves the trip", () => {
    expect(stayAfter(datesOf(11, 13))).toEqual([{ checkIn: "2025-01-11", nights: 1 }]);
  });
  it("does not change when the trip gets longer or ends earlier", () => {
    expect(stayAfter(datesOf(9, 13))).toEqual([{ checkIn: "2025-01-10", nights: 2 }]);
    expect(stayAfter(datesOf(10, 11))).toEqual([{ checkIn: "2025-01-10", nights: 2 }]);
  });
});
