import { expect, it } from "vitest";

import { NewTripSchema } from "./types";

const accepts = (startDate: string) =>
  NewTripSchema.safeParse({
    title: "Trip",
    destination: { name: "Rome" },
    startDate,
    endDate: "2026-12-31",
  }).success;

it("accepts calendar days and rejects instants and impossible days", () => {
  expect(accepts("2026-12-16")).toBe(true);
  expect(accepts("2026-12-16T00:52:00.000Z")).toBe(false);
  expect(accepts("2026-02-30")).toBe(false);
});
