import { expect, it } from "vitest";
import type { DayPlan } from "@/features/activity/types";
import { getActivityDestination } from "./dragUtils";

const days: DayPlan[] = [
  { id: "1", label: "Day 1", activities: ["a", "b", "c"].map((id) => ({ id, title: id })) },
  { id: "2", label: "Day 2", activities: [{ id: "d", title: "d" }] },
  { id: "3", label: "Day 3", activities: [] },
];

it.each([
  ["c", "b", false, "1", "b"],
  ["a", "c", false, "1", "c"],
  ["a", "b", true, "1", "c"],
  ["a", "c", true, "1", undefined],
  ["a", "d", false, "2", "d"],
  ["a", "2", false, "2", undefined],
  ["a", "3", false, "3", undefined],
] as const)("moves %s over %s (keyboard: %s)", (source, target, keyboard, day, before) => {
  expect(getActivityDestination(days, source, target, keyboard)).toEqual({
    toDayId: day,
    beforeActivityId: before,
  });
});

it.each(["a", "b", "unknown", undefined])("ignores an invalid or unchanged drop on %s", (target) => {
  expect(getActivityDestination(days, "a", target, false)).toBeNull();
});
