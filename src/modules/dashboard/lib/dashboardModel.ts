import { differenceInCalendarDays, parseISO } from "date-fns";

import type { UserDestination, UserPlannerSummary } from "@/features/plan/types";

export type DashboardTrip = {
  plan: UserPlannerSummary;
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

function toDashboardTrip(plan: UserPlannerSummary, today: string): DashboardTrip {
  const { startDate, endDate } = plan;
  return {
    plan,
    dayCount: differenceInCalendarDays(parseISO(endDate), parseISO(startDate)) + 1,
    currentDay: differenceInCalendarDays(parseISO(today), parseISO(startDate)) + 1,
    inProgress: startDate <= today && today <= endDate,
  };
}

/**
 * Puts each trip in one place: the highlighted card, the next trips or the previous trips.
 * `today` and the dates of a trip are day IDs (YYYY-MM-DD), so their text order is their date order.
 */
export function arrangeTrips(plans: UserPlannerSummary[], today: string): DashboardTrips {
  const trips = plans.map((plan) => toDashboardTrip(plan, today));
  const [highlighted = null, ...next] = trips
    .filter(({ plan }) => plan.endDate >= today)
    .sort((a, b) => a.plan.startDate.localeCompare(b.plan.startDate));
  const previous = trips
    .filter(({ plan }) => plan.endDate < today)
    .sort((a, b) => b.plan.endDate.localeCompare(a.plan.endDate));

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
