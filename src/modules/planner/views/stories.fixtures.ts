import { useState } from "react";

import { activityGroups } from "@/features/activity/lib/dayOperations";
import type { Stay } from "@/features/activity/lib/stays";
import type { Activity, DayPlan, Itinerary } from "@/features/activity/types";
import { applyEvent } from "@/features/events/lib/eventReducer";
import {
  type ActivityDestination,
  type ActivityMove,
  moveActivitiesOperations,
  moveActivityOperation,
} from "@/features/events/lib/planOperations";
import type { PlanOperation } from "@/features/events/types";

export const lisbon = { latitude: 38.7223, longitude: -9.1393 };

export const lisbonDays: DayPlan[] = [
  {
    id: "2026-12-07",
    label: "Mon, 07 Dec",
    position: "1000",
    activities: [
      {
        id: "castle",
        title: "São Jorge Castle",
        position: "1000",
        address: "Rua de Santa Cruz do Castelo, Lisbon",
        startTime: "09:30",
        duration: 2,
        latitude: 38.7139,
        longitude: -9.1335,
      },
      {
        id: "cathedral",
        title: "Lisbon Cathedral",
        position: "2000",
        startTime: "12:00",
        latitude: 38.7098,
        longitude: -9.1326,
      },
      { id: "lunch", title: "Lunch at the market", position: "3000" },
    ],
  },
  {
    id: "2026-12-08",
    label: "Tue, 08 Dec",
    position: "2000",
    activities: [
      {
        id: "tower",
        title: "Belém Tower",
        position: "1000",
        address: "Avenida Brasília, Lisbon",
        startTime: "10:00",
        duration: 1.5,
        latitude: 38.6916,
        longitude: -9.216,
      },
    ],
  },
  { id: "2026-12-09", label: "Wed, 09 Dec", position: "3000", activities: [] },
];

export const lisbonIdeas: Activity[] = [
  {
    id: "oceanarium",
    title: "Lisbon Oceanarium",
    address: "Esplanada Dom Carlos I, Lisbon",
    latitude: 38.7635,
    longitude: -9.0937,
  },
  { id: "fado", title: "Fado night in Alfama" },
];

export const emptyDays: DayPlan[] = lisbonDays.map((day) => ({ ...day, activities: [] }));

const hotel: Activity = {
  id: "hotel",
  title: "Hotel Lisboa Plaza",
  address: "Travessa do Salitre 7, Lisbon",
  latitude: 38.7196,
  longitude: -9.1468,
  startTime: "15:00",
  checkOutTime: "11:00",
  nights: lisbonDays.length - 1,
};
export const lisbonStays: Stay[] = [
  { activity: hotel, checkIn: lisbonDays[0].id, checkOut: lisbonDays[lisbonDays.length - 1].id },
];

/** Keeps the trip in memory, so dragging an activity works as in the planner. */
export function useStoryDays(initialDays: DayPlan[], initialIdeas: Activity[] = []) {
  const [itinerary, setItinerary] = useState<Itinerary>({ days: initialDays, ideas: initialIdeas });
  const apply = (operation: PlanOperation) => setItinerary((current) => applyEvent(current, operation));
  return {
    ...itinerary,
    createActivity: (dayId: string, activity: Activity) =>
      apply({
        type: "activity.created",
        payload: { dayId, activity, position: String(Number.MAX_SAFE_INTEGER) },
      }),
    updateActivity: (activityId: string, patch: Partial<Activity>) =>
      apply({ type: "activity.updated", payload: { activityId, patch } }),
    deleteActivity: (activityId: string) => apply({ type: "activity.deleted", payload: { activityId } }),
    moveActivity: (activityId: string, destination: ActivityDestination) =>
      setItinerary((current) =>
        moveActivityOperation(activityGroups(current), activityId, destination).reduce(applyEvent, current)
      ),
    moveActivities: (moves: ActivityMove[]) =>
      setItinerary((current) => moveActivitiesOperations(current, moves).reduce(applyEvent, current)),
  };
}
