import { describe, expect, it } from "vitest";
import { buildInitialDays, formatDay } from "./dayOperations";

describe("formatDay", () => {
  it("formats date into DayPlan id and label", () => {
    const date = new Date("2024-01-15T12:00:00");

    const result = formatDay(date);

    expect(result.id).toBe("2024-01-15");
    expect(result.label).toMatch(/Mon, 15 Jan/);
  });
});

describe("buildInitialDays", () => {
  it("creates empty days for each date", () => {
    const dates = [new Date("2024-01-01"), new Date("2024-01-02"), new Date("2024-01-03")];

    const result = buildInitialDays(dates);

    expect(result).toMatchObject([
      { id: "2024-01-01", activities: [] },
      { id: "2024-01-02", activities: [] },
      { id: "2024-01-03", activities: [] },
    ]);
  });
});
