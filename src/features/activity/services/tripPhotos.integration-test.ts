import { randomUUID } from "node:crypto";
import {
  admin,
  anonymous,
  cleanupFixtures,
  createPlan,
  localClient,
  signup,
} from "@tests/integration/supabase";
import { afterEach, beforeEach, expect, it } from "vitest";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/features/demo/lib/demo";
import { EventsRepository } from "@/features/events/repositories/EventsRepository";
import { appendEvents } from "@/features/events/services/appendEvents";
import type { PlanOperation } from "@/features/events/types";
import { IDEAS_ID } from "../types";
import { discardTripPhotos, uploadTripPhoto } from "./tripPhotos";

const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const jpeg = bytes.toString("base64");

let owner: Awaited<ReturnType<typeof signup>>;
let planId: string;

beforeEach(async () => {
  owner = await signup();
  if (owner.error) throw new Error("Photo fixture signup failed.");
  planId = await createPlan(owner.client);
});
afterEach(async () => {
  await discardTripPhotos(admin, planId);
  await cleanupFixtures();
});

async function append(...operations: PlanOperation[]) {
  const { version } = await new EventsRepository(owner.client).fetchSnapshot(planId);
  return appendEvents(
    owner.client,
    planId,
    version,
    operations.map((operation) => ({ ...operation, id: randomUUID() }))
  );
}

async function addActivity(id: string, photo: string) {
  await append({
    type: "activity.created",
    payload: { dayId: "2026-10-01", position: "1024", activity: { id, title: "Museum", photo } },
  });
}

async function files() {
  const { data } = await admin.storage.from("photos").list(`trips/${planId}`);
  return data?.map(({ name }) => `trips/${planId}/${name}`).sort();
}

it("deletes a file once no activity of the trip shows it", async () => {
  const [first, second, other] = await Promise.all(
    [1, 2, 3].map(() => uploadTripPhoto(owner.client, planId, jpeg))
  );
  await addActivity("a", first);
  await addActivity("b", other);

  await append({ type: "activity.updated", payload: { activityId: "a", patch: { photo: second } } });
  expect(await files()).toEqual([second, other].sort());

  await append({ type: "activity.updated", payload: { activityId: "a", patch: { title: "Palace" } } });
  expect(await files()).toEqual([second, other].sort());

  await append({ type: "activity.updated", payload: { activityId: "a", patch: { photo: "" } } });
  expect(await files()).toEqual([other]);

  await append({ type: "activity.deleted", payload: { activityId: "b" } });
  expect(await files()).toEqual([]);
});

it("keeps the file of an activity that goes back to the ideas", async () => {
  const photo = await uploadTripPhoto(owner.client, planId, jpeg);
  await addActivity("a", photo);
  await append({
    type: "activity.moved",
    payload: { activityId: "a", fromDayId: "2026-10-01", toDayId: IDEAS_ID, position: "1024" },
  });
  expect(await files()).toEqual([photo]);
  await append({ type: "activity.deleted", payload: { activityId: "a" } });
  expect(await files()).toEqual([]);
});

it("keeps the file when the change is refused because the trip moved on", async () => {
  const photo = await uploadTripPhoto(owner.client, planId, jpeg);
  await addActivity("a", photo);
  const stale = { id: randomUUID(), type: "activity.deleted" as const, payload: { activityId: "a" } };
  expect((await appendEvents(owner.client, planId, 0, [stale])).events).toEqual([]);
  expect(await files()).toEqual([photo]);
});

it("deletes every file of a deleted trip", async () => {
  await uploadTripPhoto(owner.client, planId, jpeg);
  await uploadTripPhoto(owner.client, planId, jpeg);
  await discardTripPhotos(admin, planId);
  expect(await files()).toEqual([]);
});

it("lets only the people on the trip add and delete its photos", async () => {
  const member = await signup();
  const stranger = await signup();
  await owner.client.rpc("add_plan_member_by_email", { _plan_id: planId, _email: member.email });

  const photo = await uploadTripPhoto(member.client, planId, jpeg);
  for (const { client } of [stranger, { client: anonymous }]) {
    await expect(uploadTripPhoto(client, planId, jpeg)).rejects.toThrow();
    await client.storage.from("photos").remove([photo]);
    expect((await client.storage.from("photos").list(`trips/${planId}`)).data).toEqual([]);
  }
  expect(await files()).toEqual([photo]);
});

it("refuses a file that is not a JPEG", async () => {
  const html = Buffer.from("<script>").toString("base64");
  await expect(uploadTripPhoto(owner.client, planId, html)).rejects.toMatchObject({ code: "BAD_REQUEST" });
});

it("shows the photo to someone who gets an invite", async () => {
  const photo = await uploadTripPhoto(owner.client, planId, jpeg);
  await addActivity("a", photo);
  const { data: link } = await admin
    .from("plan_invite_links")
    .insert({ plan_id: planId, created_by: owner.data.user?.id ?? "" })
    .select("token")
    .single();
  const { data } = await anonymous.rpc("get_plan_invite", { _token: link?.token ?? "" });
  expect(JSON.stringify(data)).toContain(photo);
});

it("does not let a visitor add a photo to a trip of the demo account", async () => {
  const visitor = localClient();
  await visitor.auth.signInWithPassword({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
  const { data: trips } = await visitor.from("plans").select("id").limit(1);
  const demoTrip = trips?.[0]?.id;
  if (!demoTrip) throw new Error("The demo account has no trip.");
  await expect(uploadTripPhoto(visitor, demoTrip, jpeg)).rejects.toThrow();
});
