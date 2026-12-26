import { describe, expect, it } from "vitest";
import type { DayPlan } from "@/features/activity/types";
import { tripProgress } from "./tripProgress";

const days: DayPlan[] = [
  { id: "2027-04-10", label: "Day 1", activities: [{ id: "arrival", title: "Arrival" }] },
  {
    id: "2027-04-11",
    label: "Day 2",
    // The list keeps the order of the traveler, not the order of the clock.
    activities: [
      { id: "dinner", title: "Dinner", startTime: "20:00", duration: 5 },
      { id: "museum", title: "Museum", startTime: "10:00", duration: 1.5 },
      { id: "shopping", title: "Shopping" },
      { id: "lunch", title: "Lunch", startTime: "13:00" },
    ],
  },
  {
    id: "2027-04-12",
    label: "Day 3",
    activities: [{ id: "flight", title: "Flight", startTime: "09:00" }],
  },
];

describe("tripProgress", () => {
  it.each([
    ["08:00", ["arrival"], "museum"],
    ["10:14", ["arrival"], "museum"],
    ["10:15", ["arrival"], "lunch"],
    ["11:29", ["arrival"], "lunch"],
    ["11:30", ["arrival", "museum"], "lunch"],
    ["19:59", ["arrival", "museum"], "dinner"],
    ["20:00", ["arrival", "museum", "lunch"], "dinner"],
    ["23:59", ["arrival", "museum", "lunch"], null],
  ])("at %s has %j behind and %s next", (time, past, nextId) => {
    const progress = tripProgress(days, `2027-04-11T${time}`);
    expect([...progress.past].sort()).toEqual([...past].sort());
    expect(progress.next?.id ?? null).toBe(nextId);
  });

  it.each([null, "2027-04-09T12:00", "2027-04-13T12:00"])("marks nothing at %s", (now) => {
    expect(tripProgress(days, now)).toEqual({ past: new Set(), next: null });
  });
});
