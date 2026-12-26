import { describe, expect, it } from "vitest";

import type { Activity, DayPlan } from "../types";
import { addNights, nextStay, nightsBetween, splitStays, staysOn } from "./stays";

const trip = (...lists: Activity[][]): DayPlan[] =>
  lists.map((activities, index) => ({ id: `2027-03-${27 + index}`, label: "", activities }));
const stay = (id: string, nights: number): Activity => ({ id, title: id, nights });
const museum: Activity = { id: "museum", title: "Museum" };

it("counts nights across the end of a month and a clock change", () => {
  expect(addNights("2027-03-27", 5)).toBe("2027-04-01");
  expect(nightsBetween("2027-03-27", "2027-04-01")).toBe(5);
  expect(nightsBetween("2027-03-27", "2027-03-27")).toBe(1);
});

it("shows a stay on each day from check-in to check-out, and keeps it out of the activities", () => {
  const { days, stays } = splitStays(trip([museum], [stay("inn", 2)], [], [], []));
  expect(days.map(({ activities }) => activities)).toEqual([[museum], [], [], [], []]);
  expect(days.map(({ id }) => staysOn(stays, id).length)).toEqual([0, 1, 1, 1, 0]);
});

it("shows both places on the day that people change from one to the other", () => {
  const { stays } = splitStays(trip([stay("inn", 1)], [stay("camp", 1)], []));
  expect(staysOn(stays, "2027-03-28").map(({ activity }) => activity.id)).toEqual(["inn", "camp"]);
});

describe("the dates of a new stay", () => {
  it("covers the whole trip", () => {
    expect(nextStay(trip([], [museum], [], []))).toEqual({ checkIn: "2027-03-27", nights: 3 });
    expect(nextStay(trip([]))).toEqual({ checkIn: "2027-03-27", nights: 1 });
    expect(nextStay([])).toBeNull();
  });

  it("starts where the stays that exist end", () => {
    expect(nextStay(trip([stay("inn", 1)], [], [], []))).toEqual({ checkIn: "2027-03-28", nights: 2 });
    expect(nextStay(trip([stay("inn", 3)], [], [], []))).toEqual({ checkIn: "2027-03-27", nights: 3 });
  });
});
