import { describe, expect, it } from "vitest";

import { firstAfter, getActivityDuration, getActivityEndTime, isInOrder } from "./schedule";

describe("activity schedule calculations", () => {
  it("derives end time from duration, including overnight activities", () => {
    expect(getActivityEndTime("08:00", "3.5")).toBe("11:30");
    expect(getActivityEndTime("23:30", "1.5")).toBe("01:00");
  });

  it("derives duration from start and end times, including overnight activities", () => {
    expect(getActivityDuration("08:00", "11:30")).toBe("3.5");
    expect(getActivityDuration("23:30", "01:00")).toBe("1.5");
  });

  it("returns an empty value for incomplete or invalid times", () => {
    expect(getActivityEndTime("", "1")).toBe("");
    expect(getActivityEndTime("08:00", "")).toBe("");
    expect(getActivityEndTime("08:00", "-1")).toBe("");
    expect(getActivityDuration("", "09:00")).toBe("");
    expect(getActivityDuration("08:00", "")).toBe("");
  });
});

describe("the order of a day", () => {
  const at = (id: string, startTime?: string) => ({ id, title: id, startTime });
  const day = [at("a", "09:00"), at("b"), at("c", "14:00")];

  it("finds what starts after a time, and skips what has no time", () => {
    expect(firstAfter(day, "08:00")?.id).toBe("a");
    expect(firstAfter(day, "09:00")?.id).toBe("c");
    expect(firstAfter(day, "14:00")).toBeUndefined();
  });

  it.each([
    ["08:59", false],
    ["09:00", true],
    ["14:00", true],
    ["14:01", false],
  ])("knows if the one in the middle can start at %s", (time, expected) => {
    expect(isInOrder(day, "b", time)).toBe(expected);
  });
});
