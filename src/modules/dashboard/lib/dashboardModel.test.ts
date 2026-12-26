import { describe, expect, it } from "vitest";

import type { UserPlannerSummary } from "@/features/plan/types";

import { arrangeTrips, buildCountrySummaries } from "./dashboardModel";

const today = new Date(2026, 8, 6);

function trip(id: string, startDate: string | null, endDate: string | null): UserPlannerSummary {
  return { id, title: id, destination: null, startDate, endDate, coverImage: null };
}

const arrange = (...plans: UserPlannerSummary[]) => {
  const { highlighted, next, previous } = arrangeTrips(plans, today);
  return {
    highlighted: highlighted?.plan.id ?? null,
    next: next.map(({ plan }) => plan.id),
    previous: previous.map(({ plan }) => plan.id),
  };
};

describe("arrangeTrips", () => {
  const current = trip("current", "2026-09-05", "2026-09-09");
  const soon = trip("soon", "2026-09-15", "2026-09-20");

  it("highlights the current trip and orders the others by how close they are", () => {
    expect(
      arrange(
        trip("old", "2026-03-01", "2026-03-05"),
        trip("later", "2026-11-01", "2026-11-05"),
        trip("recent", "2026-08-01", "2026-08-05"),
        soon,
        current
      )
    ).toEqual({ highlighted: "current", next: ["soon", "later"], previous: ["recent", "old"] });
  });

  it("highlights a trip on its last day before one that starts today", () => {
    const lastDay = trip("last-day", "2026-09-01", "2026-09-06");
    expect(arrange(trip("starts-today", "2026-09-06", null), lastDay).highlighted).toBe("last-day");
  });

  it("highlights nothing when every trip is over", () => {
    expect(arrange(trip("past", "2026-08-01", "2026-08-05"))).toEqual({
      highlighted: null,
      next: [],
      previous: ["past"],
    });
  });

  it.each([
    [null, "2026-09-09"],
    ["2026-09-05", null],
    ["invalid", "2026-09-09"],
    ["2026-09-05", "invalid"],
    ["2026-09-05", "2026-09-03"],
  ])("keeps a trip with the dates %s and %s after the dated ones", (start, end) => {
    expect(arrange(trip("undated", start, end), current, soon)).toEqual({
      highlighted: "current",
      next: ["soon", "undated"],
      previous: [],
    });
  });

  it.each([
    ["2026-09-06", "2026-09-06", { dayCount: 1, currentDay: 1, inProgress: true }],
    ["2026-09-05", "2026-09-09", { dayCount: 5, currentDay: 2, inProgress: true }],
    ["2026-09-10", "2026-09-12", { dayCount: 3, currentDay: -3, inProgress: false }],
    ["2026-09-10", null, { dayCount: null, currentDay: -3, inProgress: false }],
  ])("measures a trip from %s to %s", (start, end, expected) => {
    expect(arrangeTrips([trip("trip", start, end)], today).highlighted).toMatchObject(expected);
  });
});

describe("buildCountrySummaries", () => {
  const brazil = { planId: "plan-1", planTitle: "Brazil", country: " BR ", activityCount: 2 };

  it("groups destinations by normalized country", () => {
    expect(
      buildCountrySummaries([
        brazil,
        { planId: "plan-3", planTitle: "Bahia", country: "br", activityCount: 3 },
        { planId: "plan-2", planTitle: "Portugal", country: "PT", activityCount: 1 },
      ])
    ).toEqual([
      {
        code: "br",
        activityCount: 5,
        trips: [
          { id: "plan-1", title: "Brazil" },
          { id: "plan-3", title: "Bahia" },
        ],
      },
      { code: "pt", activityCount: 1, trips: [{ id: "plan-2", title: "Portugal" }] },
    ]);
  });

  it("ignores destinations without a country", () => {
    expect(
      buildCountrySummaries([
        { ...brazil, country: null },
        { ...brazil, country: "  " },
      ])
    ).toEqual([]);
  });
});
