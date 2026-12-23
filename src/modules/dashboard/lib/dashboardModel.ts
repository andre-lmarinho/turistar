import { differenceInCalendarDays, isValid, parseISO, startOfToday } from "date-fns";

import type { UserDestination, UserPlannerSummary } from "@/features/plan/types";

export type DashboardTrip = {
  plan: UserPlannerSummary;
  /** Null when the trip has no valid start. */
  start: Date | null;
  /** Null when the trip has no valid end. */
  end: Date | null;
  /** Null when the dates do not form a range. */
  dayCount: number | null;
  /** Which day of the trip is today. Zero or less before the trip, and null without a start. */
  currentDay: number | null;
  inProgress: boolean;
};

type DashboardTrips = {
  highlighted: DashboardTrip | null;
  next: DashboardTrip[];
  previous: DashboardTrip[];
};

function parseDay(day: string | null): Date | null {
  const date = parseISO(day ?? "");
  return isValid(date) ? date : null;
}

function toDashboardTrip(plan: UserPlannerSummary, today: Date): DashboardTrip {
  const start = parseDay(plan.startDate);
  const end = parseDay(plan.endDate);
  const isRange = start !== null && end !== null && start <= end;
  return {
    plan,
    start,
    end,
    dayCount: isRange ? differenceInCalendarDays(end, start) + 1 : null,
    currentDay: start && differenceInCalendarDays(today, start) + 1,
    inProgress: isRange && start <= today && today <= end,
  };
}

const startTime = ({ start }: DashboardTrip) => start?.getTime() ?? Infinity;

/** Puts each trip in one place: the highlighted card, the next trips or the previous trips. */
export function arrangeTrips(plans: UserPlannerSummary[], today = startOfToday()): DashboardTrips {
  const trips = plans.map((plan) => toDashboardTrip(plan, today));
  const [highlighted = null] = trips
    .filter(({ start, inProgress }) => start !== null && (start >= today || inProgress))
    .sort((a, b) => startTime(a) - startTime(b));

  const rest = trips.filter((trip) => trip !== highlighted);
  const isPrevious = ({ end, dayCount }: DashboardTrip) => dayCount !== null && end !== null && end < today;
  // Trips without valid dates are still to be planned, so they go after the dated ones.
  const dated = rest.filter((trip) => trip.dayCount !== null && !isPrevious(trip));
  const undated = rest.filter((trip) => trip.dayCount === null);

  return {
    highlighted,
    next: [...dated.sort((a, b) => startTime(a) - startTime(b)), ...undated],
    previous: rest.filter(isPrevious).sort((a, b) => Number(b.end) - Number(a.end)),
  };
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
    if (!summary.trips.some(({ id }) => id === planId)) summary.trips.push({ id: planId, title: planTitle });
    countries.set(code, summary);
  }

  return [...countries.values()];
}
