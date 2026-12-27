import { differenceInCalendarDays, parseISO, startOfToday } from "date-fns";

import type { UserDestination, UserPlannerSummary } from "@/features/plan/types";

export type DashboardTrip = {
  plan: UserPlannerSummary;
  start: Date;
  end: Date;
  dayCount: number;
  /** Which day of the trip is today. Zero or less before the trip. */
  currentDay: number;
  inProgress: boolean;
};

type DashboardTrips = {
  highlighted: DashboardTrip | null;
  next: DashboardTrip[];
  previous: DashboardTrip[];
};

function toDashboardTrip(plan: UserPlannerSummary, today: Date): DashboardTrip {
  const start = parseISO(plan.startDate);
  const end = parseISO(plan.endDate);
  return {
    plan,
    start,
    end,
    dayCount: differenceInCalendarDays(end, start) + 1,
    currentDay: differenceInCalendarDays(today, start) + 1,
    inProgress: start <= today && today <= end,
  };
}

/** Puts each trip in one place: the highlighted card, the next trips or the previous trips. */
export function arrangeTrips(plans: UserPlannerSummary[], today = startOfToday()): DashboardTrips {
  const trips = plans.map((plan) => toDashboardTrip(plan, today));
  const [highlighted = null, ...next] = trips
    .filter(({ end }) => end >= today)
    .sort((a, b) => Number(a.start) - Number(b.start));
  const previous = trips.filter(({ end }) => end < today).sort((a, b) => Number(b.end) - Number(a.end));

  return { highlighted, next, previous };
}

type TravelCountry = {
  code: string;
  activityCount: number;
  trips: { id: string; title: string }[];
};

export function buildCountrySummaries(destinations: UserDestination[]): TravelCountry[] {
  const countries = new Map<string, TravelCountry>();

  for (const { country, planId, planTitle, activityCount } of destinations) {
    const code = country?.trim().toLowerCase();
    if (!code) continue;
    const summary = countries.get(code) ?? { code, activityCount: 0, trips: [] };
    summary.activityCount += activityCount;
    summary.trips.push({ id: planId, title: planTitle });
    countries.set(code, summary);
  }

  return [...countries.values()];
}
