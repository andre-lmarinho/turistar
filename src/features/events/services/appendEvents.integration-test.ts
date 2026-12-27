import { randomUUID } from "node:crypto";
import { anonymous, cleanupFixtures, createPlan, signup } from "@tests/integration/supabase";
import { afterEach, beforeEach, expect, it } from "vitest";
import { IDEAS_ID } from "@/features/activity/types";
import { PlanRepository } from "@/features/plan/repositories/PlanRepository";
import type { Json } from "@/supabase/types";
import { EventsRepository } from "../repositories/EventsRepository";
import type { EventInsert, PlanOperation } from "../types";
import { appendEvents } from "./appendEvents";

type ActivityPatch = Extract<PlanOperation, { type: "activity.updated" }>["payload"]["patch"];

let owner: Awaited<ReturnType<typeof signup>>;
let planId: string;
let events: EventsRepository;

beforeEach(async () => {
  owner = await signup();
  if (owner.error || !owner.data.user) throw new Error("Event fixture signup failed.");
  planId = await createPlan(owner.client);
  events = new EventsRepository(owner.client);
});
afterEach(cleanupFixtures);

function createActivity(): EventInsert {
  return {
    id: randomUUID(),
    type: "activity.created",
    payload: {
      dayId: "2026-10-01",
      position: "1024",
      activity: { id: "activity-1", title: "Museum", latitude: 0, longitude: -43.2 },
    },
  };
}
function updateActivity(patch: ActivityPatch): EventInsert {
  return { id: randomUUID(), type: "activity.updated", payload: { activityId: "activity-1", patch } };
}

it.each([
  { latitude: null, longitude: null },
  { latitude: 0, longitude: 0 },
  { title: "Updated museum" },
] satisfies ActivityPatch[])(
  "persists coordinates through the real service, event log, and snapshot: %j",
  async (patch) => {
    await appendEvents(owner.client, planId, 0, [createActivity()]);
    const appended = await appendEvents(owner.client, planId, 1, [updateActivity(patch)]);
    expect(appended.version).toBe(2);
    expect((await events.fetchEvents(planId, 0)).map(({ version }) => version)).toEqual([1, 2]);
    expect((await events.fetchEvents(planId, 1))[0].payload).toEqual({ activityId: "activity-1", patch });
    const snapshot = await events.fetchSnapshot(planId);
    expect(snapshot.version).toBe(2);
    const activity = snapshot.days[0].activities[0];
    if (patch.latitude === null) {
      expect(activity.latitude).toBeUndefined();
      expect(activity.longitude).toBeUndefined();
      return;
    }
    expect(activity).toMatchObject({ latitude: 0, longitude: patch.longitude ?? -43.2, ...patch });
  }
);

it("refuses to leave a trip without days", async () => {
  const { error } = await owner.client.rpc("append_plan_events", {
    plan_id: planId,
    base_version: 0,
    events: [],
    snapshot_state: { days: [] },
  });
  expect(error?.code).toBe("23514");
});

it("stores an idea beside the days, and leaves the dates of the trip alone", async () => {
  const readDates = () => owner.client.from("plans").select("start_date, end_date").eq("id", planId).single();
  await appendEvents(owner.client, planId, 0, [createActivity()]);
  const { data: dates } = await readDates();
  await appendEvents(owner.client, planId, 1, [
    {
      id: randomUUID(),
      type: "activity.created",
      payload: { dayId: IDEAS_ID, activity: { id: "idea-1", title: "Park" }, position: "1024" },
    },
    {
      id: randomUUID(),
      type: "activity.moved",
      payload: { activityId: "activity-1", fromDayId: "2026-10-01", toDayId: IDEAS_ID, position: "2048" },
    },
  ]);
  const snapshot = await events.fetchSnapshot(planId);
  expect(snapshot.ideas.map(({ id }) => id)).toEqual(["idea-1", "activity-1"]);
  expect(snapshot.days.map(({ activities }) => activities)).toEqual([[], []]);
  expect(dates).toEqual({ start_date: "2026-10-01", end_date: "2026-10-02" });
  expect((await readDates()).data).toEqual(dates);
});

it("preserves the event log and snapshot when a stale writer appends", async () => {
  await appendEvents(owner.client, planId, 0, [createActivity()]);
  const before = await events.fetchSnapshot(planId);
  expect(await appendEvents(owner.client, planId, 0, [updateActivity({ title: "Stale edit" })])).toEqual({
    version: 1,
    events: [],
  });
  expect(await events.fetchEvents(planId, 0)).toHaveLength(1);
  expect(await events.fetchSnapshot(planId)).toEqual(before);
});

it("rolls back an entire RPC batch when its second event violates database validation", async () => {
  const before = await events.fetchSnapshot(planId);
  const { error } = await owner.client.rpc("append_plan_events", {
    plan_id: planId,
    base_version: 0,
    events: [
      createActivity() as unknown as Json,
      { id: randomUUID(), type: "activity.created", payload: {} },
    ],
  });
  expect(error?.code).toBe("22023");
  expect(await events.fetchEvents(planId, 0)).toEqual([]);
  expect(await events.fetchSnapshot(planId)).toEqual(before);
});

it("serializes concurrent writers sharing a base version", async () => {
  await appendEvents(owner.client, planId, 0, [createActivity()]);
  const results = await Promise.allSettled([
    appendEvents(owner.client, planId, 1, [updateActivity({ title: "First contender" })]),
    appendEvents(owner.client, planId, 1, [updateActivity({ title: "Second contender" })]),
  ]);
  const writes = results.map((result) => {
    if (result.status === "rejected") throw result.reason;
    return result.value;
  });
  expect(writes.map(({ events }) => events.length).sort()).toEqual([0, 1]);
  expect(writes.map(({ version }) => version)).toEqual([2, 2]);
  const history = await events.fetchEvents(planId, 0);
  expect(history).toHaveLength(2);
  const winner = writes.find(({ events }) => events.length === 1)?.events[0];
  if (winner?.type !== "activity.updated") throw new Error("No winning activity update.");
  expect((await events.fetchSnapshot(planId)).days[0].activities[0].title).toBe(winner.payload.patch.title);
});

it("allows invited members to write while denying outsider and anonymous access", async () => {
  const member = await signup();
  const outsider = await signup();
  if (!member.data.user || !outsider.data.user) throw new Error("Membership fixture signup failed.");
  expect(await new PlanRepository(outsider.client).fetchPlan("id", planId)).toBeNull();
  const { error: inviteError } = await owner.client.rpc("add_plan_member_by_email", {
    _plan_id: planId,
    _email: member.email,
  });
  expect(inviteError).toBeNull();
  const spoofed = { ...createActivity(), actorId: outsider.data.user.id, actor_id: outsider.data.user.id };
  await appendEvents(member.client, planId, 0, [spoofed]);
  const { data: actors } = await owner.client.from("plan_events").select("actor_id").eq("plan_id", planId);
  expect(actors).toEqual([{ actor_id: member.data.user.id }]);
  const before = await events.fetchSnapshot(planId);
  const outsiderEvents = new EventsRepository(outsider.client);
  expect(await outsiderEvents.fetchEvents(planId, 0)).toEqual([]);
  await expect(
    outsiderEvents.appendEvents(planId, 1, [updateActivity({ title: "Unauthorized" })])
  ).rejects.toThrow(/not authorized/);
  const denied = await anonymous.from("plans").select("id").eq("id", planId);
  expect(denied.error?.code).toBe("42501");
  expect(await events.fetchEvents(planId, 0)).toHaveLength(1);
  expect(await events.fetchSnapshot(planId)).toEqual(before);
});
