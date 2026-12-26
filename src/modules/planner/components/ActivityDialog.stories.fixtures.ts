import type { Activity, DayPlan } from "@/features/activity/types";

export const activityWithDetails: Activity = {
  id: "activity-museum",
  title: "Visit the museum",
  description: "Permanent collection and the temporary photography exhibit.",
  address: "Rua das Flores 12, Lisbon",
  startTime: "10:00",
  duration: 2,
  budget: 25,
  latitude: 38.7139,
  longitude: -9.1394,
};

const activityWithoutDetails: Activity = {
  id: "activity-lunch",
  title: "Lunch at the market",
};

export const longActivity: Activity = {
  id: "activity-long",
  title:
    "Guided tour of the historic old town, the cathedral, and the riverside promenade with a local historian",
  description:
    "Meet the guide at the main square. The walk covers the old town, the cathedral and the riverside promenade, with stops for photographs and local stories. Bring comfortable shoes and water.",
  address: "Praça do Comércio 1, 1100-148 Lisboa, Portugal",
  startTime: "09:30",
  duration: 3.5,
  budget: 1234.56,
};

export const populatedDay: DayPlan = {
  id: "2026-12-07",
  label: "Day 1",
  activities: [activityWithDetails, activityWithoutDetails],
};

const emptyDay: DayPlan = {
  id: "2026-12-08",
  label: "Day 2",
  activities: [],
};

export const daysWithActivities: DayPlan[] = [populatedDay, emptyDay];
