import { describe, expect, it } from "vitest";

import { getActivityDuration, getActivityEndTime } from "./schedule";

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
