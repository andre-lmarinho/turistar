import { describe, expect, it } from "vitest";

import { EventInsertSchema } from "./types";

const parse = (type: string, payload: unknown) =>
  EventInsertSchema.safeParse(JSON.parse(JSON.stringify({ id: "event-1", type, payload })));
const updateWith = (patch: unknown) => parse("activity.updated", { activityId: "a1", patch });

describe("EventInsertSchema", () => {
  it.each([{ latitude: null, longitude: null }, { latitude: 0, longitude: 0 }, { title: "New title" }])(
    "keeps cleared, zero and omitted coordinates apart: %j",
    (patch) => {
      expect(updateWith(patch).data?.payload).toEqual({ activityId: "a1", patch });
    }
  );

  it.each(["0", true, {}, []])("rejects a coordinate that is not a number (%j)", (latitude) => {
    expect(updateWith({ latitude }).success).toBe(false);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY])("rejects %s as a coordinate", (latitude) => {
    const event = { id: "e1", type: "activity.updated", payload: { activityId: "a1", patch: { latitude } } };
    expect(EventInsertSchema.safeParse(event).success).toBe(false);
  });

  it.each([
    ["activity.updated", {}],
    ["activity.updated", { activityId: "a1", patch: null }],
    ["activity.created", { dayId: "day-1", activity: {}, position: "1024" }],
    ["day.created", { day: { id: "day-1", label: "Day 1" } }],
    ["day.archived", { dayId: "day-1" }],
  ])("rejects a malformed %s: %j", (type, payload) => {
    expect(parse(type, payload).success).toBe(false);
  });
});
