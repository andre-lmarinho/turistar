import { describe, expect, it } from "vitest";

import { tripNameSuggestion } from "./tripNameSuggestion";

describe("tripNameSuggestion", () => {
  it.each([
    [new Date(2026, 4, 2), new Date(2026, 4, 3)],
    [new Date(2026, 4, 1), new Date(2026, 4, 3)],
  ])("suggests a weekend for %s through %s", (from, to) => {
    expect(tripNameSuggestion(from, to)).toEqual({ type: "weekend" });
  });

  it("uses a numeric day count for longer trips", () => {
    expect(tripNameSuggestion(new Date(2026, 4, 1), new Date(2026, 4, 27))).toEqual({
      type: "duration",
      days: 27,
    });
  });

  it("uses a day count when the short range does not include both weekend days", () => {
    expect(tripNameSuggestion(new Date(2026, 4, 1), new Date(2026, 4, 2))).toEqual({
      type: "duration",
      days: 2,
    });
  });

  it("returns no suggestion for invalid or reversed ranges", () => {
    expect(tripNameSuggestion(new Date(Number.NaN), new Date(2026, 4, 1))).toBeNull();
    expect(tripNameSuggestion(new Date(2026, 4, 2), new Date(2026, 4, 1))).toBeNull();
  });
});
