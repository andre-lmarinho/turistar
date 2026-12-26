import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { type DayPlan, IDEAS_ID, type Itinerary } from "@/features/activity/types";
import type { PlanOperation } from "@/features/events/types";
import { usePlannerDocument } from "./usePlannerDocument";

const collaboration = vi.hoisted(() => ({ days: [] as DayPlan[], ideas: [], dispatch: vi.fn() }));
vi.mock("@/features/events/hooks/usePlanCollaboration", () => ({
  usePlanCollaboration: () => collaboration,
}));

const days: DayPlan[] = [
  { id: "2025-01-10", label: "Fri, 10 Jan", activities: [{ id: "activity-1", title: "Check-in" }] },
  { id: "2025-01-11", label: "Sat, 11 Jan", activities: [] },
];

const renderDocument = () =>
  renderHook(() =>
    usePlannerDocument({
      planId: "plan-1",
      viewerUserId: "me",
      initialItinerary: { days, ideas: [], version: 1 },
      loadedAt: "2025-01-10T12:00:00.000Z",
    })
  ).result.current;

/** The operations that the last edit makes on the given days. */
const operationsOn = (current: DayPlan[]): PlanOperation[] =>
  collaboration.dispatch.mock.lastCall?.[0]({ days: current, ideas: [] });

beforeEach(() => {
  collaboration.days = days;
  collaboration.dispatch
    .mockReset()
    .mockImplementation(
      (build: (current: Itinerary) => PlanOperation[]) => build({ days, ideas: [] }).length > 0
    );
});

describe("range", () => {
  it("covers the first to the last day", () => {
    expect(renderDocument().range).toEqual({ from: new Date(2025, 0, 10), to: new Date(2025, 0, 11) });
  });

  it.each([{ current: [] }, { current: [{ ...days[0], id: "invalid-date" }] }])(
    "is unknown for unusable dates (%j)",
    ({ current }) => {
      collaboration.days = current;
      expect(renderDocument().range).toBeUndefined();
    }
  );

  it("adds the new days of a longer trip", () => {
    renderDocument().changeRange({ from: new Date(2025, 0, 10), to: new Date(2025, 0, 12) });
    expect(operationsOn(days)).toContainEqual(
      expect.objectContaining({
        type: "day.created",
        payload: { day: expect.objectContaining({ id: "2025-01-12" }) },
      })
    );
  });

  it("treats a start alone as a one-day trip, and ignores a cleared range", () => {
    const { changeRange } = renderDocument();
    expect(changeRange({ from: undefined })).toBe(false);
    expect(collaboration.dispatch).not.toHaveBeenCalled();

    changeRange({ from: new Date(2025, 0, 10) });
    expect(operationsOn(days)).toContainEqual({
      type: "day.removed",
      payload: { dayId: "2025-01-11", moveRemainingTo: "2025-01-10" },
    });
  });
});

describe("activities", () => {
  it("creates an activity at the end of a day, and refuses a day that is gone", () => {
    const { createActivity } = renderDocument();
    const activity = { id: "new", title: "Museum" };
    expect(createActivity("2025-01-10", activity)).toBe(true);
    expect(operationsOn(days)).toEqual([
      { type: "activity.created", payload: { dayId: "2025-01-10", activity, position: expect.any(String) } },
    ]);
    expect(createActivity("2030-01-01", activity)).toBe(false);
  });

  it("creates an idea, and moves an activity to the ideas", () => {
    const { createActivity, moveActivity } = renderDocument();
    createActivity(IDEAS_ID, { id: "new", title: "Park" });
    expect(operationsOn(days)).toMatchObject([{ type: "activity.created", payload: { dayId: IDEAS_ID } }]);
    moveActivity("activity-1", { toDayId: IDEAS_ID });
    expect(operationsOn(days)).toMatchObject([{ type: "activity.moved", payload: { toDayId: IDEAS_ID } }]);
  });

  it("moves an activity on the latest days", () => {
    renderDocument().moveActivity("activity-1", { toDayId: days[1].id });
    expect(operationsOn(days)).toEqual([expect.objectContaining({ type: "activity.moved" })]);
    expect(operationsOn([])).toEqual([]);
  });

  it("moves several activities in one edit, and gives back the way to undo it", () => {
    const undo = renderDocument().moveActivities([{ activityId: "activity-1", toDayId: days[1].id }]);
    expect(operationsOn(days)).toMatchObject([
      { type: "activity.moved", payload: { activityId: "activity-1", toDayId: days[1].id } },
    ]);
    expect(collaboration.dispatch).toHaveBeenCalledTimes(1);

    const moved = [
      { ...days[0], activities: [] },
      { ...days[1], activities: days[0].activities },
    ];
    undo?.();
    expect(operationsOn(moved)).toMatchObject([{ type: "activity.moved", payload: { toDayId: days[0].id } }]);
  });

  it("has nothing to undo when no activity moved", () => {
    expect(renderDocument().moveActivities([{ activityId: "gone", toDayId: days[1].id }])).toBeNull();
  });

  it("clears coordinates explicitly, because JSON drops undefined", () => {
    renderDocument().updateActivity("activity-1", {
      address: "Changed",
      latitude: undefined,
      longitude: undefined,
    });
    expect(operationsOn(days)).toEqual([
      {
        type: "activity.updated",
        payload: { activityId: "activity-1", patch: { address: "Changed", latitude: null, longitude: null } },
      },
    ]);
  });
});
