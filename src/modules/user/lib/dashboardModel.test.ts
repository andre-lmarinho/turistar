import { describe, expect, it } from "vitest";

import type { UserDestination, UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";

import { buildCountrySummaries, getHighlightedPlan } from "./dashboardModel";

function trip(startDate: string | null, endDate: string | null): UserPlannerSummary {
  return {
    id: "trip",
    title: "Trip",
    destination: null,
    startDate,
    endDate,
    coverImage: null,
    updatedAt: null,
  };
}

describe("getHighlightedPlan", () => {
  const today = new Date(2026, 8, 1);
  it("picks the earliest eligible start, keeps ties stable and preserves list order", () => {
    const future = trip("2026-09-12", null);
    const startsToday = trip("2026-09-01", null);
    const endsToday = trip("2026-08-28", "2026-09-01");
    const current = trip("2026-08-30", "2026-09-06");
    const plans = [future, startsToday, current, endsToday, { ...endsToday }];
    expect(getHighlightedPlan(plans, today)).toBe(endsToday);
    expect(plans[0]).toBe(future);
    expect(getHighlightedPlan([future, startsToday], today)).toBe(startsToday);
    expect(getHighlightedPlan([future, trip("2026-10-01", null)], today)).toBe(future);
  });

  it("skips missing starts and past trips without a valid current end", () => {
    expect(getHighlightedPlan([], today)).toBeNull();
    expect(
      getHighlightedPlan(
        [
          trip(null, null),
          trip("invalid", null),
          trip("2026-08-28", null),
          trip("2026-08-28", "invalid"),
          trip("2026-08-28", "2026-08-31"),
        ],
        today
      )
    ).toBeNull();
  });
});

function destination(overrides: Partial<UserDestination> = {}): UserDestination {
  return {
    planId: "plan-1",
    planTitle: "Brazil",
    startDate: null,
    endDate: null,
    name: "Rio de Janeiro",
    country: "BR",
    lat: null,
    lng: null,
    activityCount: 2,
    ...overrides,
  };
}

describe("buildCountrySummaries", () => {
  it("groups destinations by normalized country and counts each trip once", () => {
    expect(
      buildCountrySummaries([
        destination({ name: "Rio", country: " BR " }),
        destination({ name: "São Paulo", country: "br", activityCount: 3 }),
        destination({ planId: "plan-2", planTitle: "Portugal", country: "PT", activityCount: 1 }),
      ])
    ).toEqual([
      {
        code: "br",
        tripCount: 1,
        locationCount: 5,
        trips: [{ id: "plan-1", title: "Brazil" }],
      },
      {
        code: "pt",
        tripCount: 1,
        locationCount: 1,
        trips: [{ id: "plan-2", title: "Portugal" }],
      },
    ]);
  });

  it("ignores destinations without a country code", () => {
    expect(buildCountrySummaries([destination({ country: null }), destination({ country: "  " })])).toEqual(
      []
    );
  });
});
