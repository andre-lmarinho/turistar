import { describe, expect, it } from "vitest";

import type { Activity, DayPlan } from "@/features/activity/types";

import { planIdeas } from "./planIdeas";

const at = (id: string, latitude: number, longitude: number, more: Partial<Activity> = {}): Activity => ({
  id,
  title: id,
  latitude,
  longitude,
  ...more,
});
const center = [
  at("trevi", 41.9009, 12.4833),
  at("pantheon", 41.8986, 12.4768),
  at("navona", 41.8992, 12.4731),
];
const vatican = [at("museums", 41.9065, 12.4536), at("basilica", 41.9022, 12.4539)];
const tivoli = at("tivoli", 41.9634, 12.796);
const noPlace = (id: string): Activity => ({ id, title: id });

const trip = (...activities: Activity[][]): DayPlan[] =>
  activities.map((list, index) => ({ id: `2027-04-1${index}`, label: "", activities: list }));

/** The activities that each day gets, in the order of the plan. */
function planned(days: DayPlan[], ideas: Activity[], now: string | null = null) {
  const moves = planIdeas(days, ideas, now);
  return days.map(({ id }) =>
    moves.filter(({ toDayId }) => toDayId === id).map(({ activityId }) => activityId)
  );
}

describe("which day an idea gets", () => {
  it("keeps close places together and starts with the most wanted one", () => {
    const [trevi, pantheon, navona] = center;
    const [museums, basilica] = vatican;
    expect(planned(trip([], [], []), [museums, trevi, basilica, tivoli, pantheon, navona])).toEqual([
      ["museums", "basilica"],
      ["trevi", "pantheon", "navona"],
      ["tivoli"],
    ]);
  });

  it("goes to the day that already has something close", () => {
    const days = trip([], [vatican[0]], [center[0]]);
    expect(planned(days, [center[1], vatican[1]])).toEqual([[], ["basilica"], ["pantheon"]]);
  });

  it("uses a free day for a place that is far from the others", () => {
    expect(planned(trip([center[0]], []), [tivoli, center[1]])).toEqual([["pantheon"], ["tivoli"]]);
  });

  it("puts ideas without a place on the emptiest days", () => {
    expect(planned(trip([noPlace("a"), noPlace("b")], [noPlace("c")]), [noPlace("x"), noPlace("y")])).toEqual(
      [["y"], ["x"]]
    );
  });
});

describe("free time", () => {
  it("fills a day up to eight hours and leaves the least wanted ideas", () => {
    const ideas = ["1", "2", "3", "4", "5"].map(noPlace);
    expect(planned(trip([]), ideas)).toEqual([["1", "2", "3", "4"]]);
    expect(planned(trip([{ ...noPlace("tour"), duration: 6 }]), ideas)).toEqual([["1"]]);
    expect(planned(trip([{ ...noPlace("tour"), duration: 7 }]), ideas)).toEqual([[]]);
  });

  it("skips a long idea that does not fit, and still places a shorter one", () => {
    const days = trip([{ ...noPlace("tour"), duration: 5 }]);
    expect(planned(days, [{ ...noPlace("hike"), duration: 4 }, noPlace("walk")])).toEqual([["walk"]]);
  });

  it("fills the days when a long idea fits in none of them", () => {
    const busy = [{ ...noPlace("tour"), duration: 4 }];
    const ideas = [{ ...noPlace("hike"), duration: 6 }, ...["1", "2", "3", "4"].map(noPlace)];
    expect(planned(trip(busy, busy), ideas).flat().sort()).toEqual(["1", "2", "3", "4"]);
  });

  it("gives a long idea a day before short ones break the free time", () => {
    const [trevi] = center;
    const [museums] = vatican;
    const hike = { ...noPlace("hike"), duration: 10 };
    expect(planned(trip([], []), [trevi, museums, hike])).toEqual([["hike"], ["trevi", "museums"]]);
  });

  it("does not plan days that are over", () => {
    expect(planned(trip([], []), center.slice(0, 2), "2027-04-11T09:00")).toEqual([
      [],
      ["trevi", "pantheon"],
    ]);
    expect(planned(trip([], []), center.slice(0, 2), "2027-04-10T21:00")).toEqual([
      [],
      ["trevi", "pantheon"],
    ]);
    expect(planned(trip([], []), center, "2027-05-01T09:00")).toEqual([[], []]);
  });
});

describe("the order in a day", () => {
  const dinner = { ...noPlace("dinner"), startTime: "20:00" };

  it("puts an idea before the dinner, and one with a time before what starts later", () => {
    const days = trip([{ ...noPlace("lunch"), startTime: "13:00" }, dinner]);
    expect(planIdeas(days, [noPlace("walk"), { ...noPlace("market"), startTime: "09:00" }], null)).toEqual([
      { activityId: "walk", toDayId: "2027-04-10", beforeActivityId: "dinner" },
      { activityId: "market", toDayId: "2027-04-10", beforeActivityId: "lunch" },
    ]);
  });

  it("does not change the days it reads", () => {
    const days = trip([dinner]);
    planIdeas(days, [noPlace("walk")], null);
    expect(days).toEqual(trip([dinner]));
  });
});
