import { admin, cleanupFixtures, createPlan, signup } from "@tests/integration/supabase";
import { afterEach, expect, it } from "vitest";
import { EventsRepository } from "@/features/events/repositories/EventsRepository";
import { PlanRepository } from "./PlanRepository";

afterEach(cleanupFixtures);

it("creates a trip with its days and with its creator as an admin", async () => {
  const { client, data } = await signup();
  const planId = await createPlan(client);

  const { days, ideas, version } = await new EventsRepository(client).fetchSnapshot(planId);
  expect({ ideas, version }).toEqual({ ideas: [], version: 0 });
  expect(days).toEqual([
    { id: "2026-10-01", label: "Thu, 01 Oct", position: "1024", activities: [] },
    { id: "2026-10-02", label: "Fri, 02 Oct", position: "2048", activities: [] },
  ]);
  expect(await new PlanRepository(client).fetchPlan("id", planId)).toMatchObject({
    members: [{ userId: data.user?.id, tier: "admin" }],
  });
});

it("still opens a trip by the slug that old links have", async () => {
  const { client } = await signup();
  const planId = await createPlan(client);
  const { data } = await admin.from("plans").select("public_slug").eq("id", planId).single();

  expect(await new PlanRepository(client).fetchPlan("public_slug", data?.public_slug ?? "")).toMatchObject({
    id: planId,
  });
});

it("patches settings independently and prevents writes from outside the trip", async () => {
  const owner = await signup();
  const member = await signup();
  const outsider = await signup();
  const planId = await createPlan(owner.client);
  expect(await new PlanRepository(owner.client).fetchPlan("id", planId)).toMatchObject({ currency: "BRL" });
  const memberEmail = member.data.user?.email;
  if (!memberEmail) throw new Error("Member fixture signup returned no email.");
  const { error: addMemberError } = await owner.client.rpc("add_plan_member_by_email", {
    _plan_id: planId,
    _email: memberEmail,
    _tier: "member",
  });
  if (addMemberError) throw new Error(`Member fixture setup failed: ${addMemberError.message}`);

  await new PlanRepository(member.client).updatePlan(planId, {
    title: "Renamed by member",
    description: "Member notes",
    currency: "EUR",
    destination: { name: "Member destination", latitude: 0, longitude: 12, country: "EC" },
  });

  const repo = new PlanRepository(owner.client);
  await expect(repo.updatePlan(planId, { currency: "euro" })).rejects.toThrow("updatePlan");
  expect(await repo.fetchPlan("id", planId)).toMatchObject({
    title: "Renamed by member",
    description: "Member notes",
    currency: "EUR",
    destination: "Member destination",
    latitude: 0,
    longitude: 12,
  });
  await repo.updatePlan(planId, { title: "New trip title" });
  await repo.updatePlan(planId, { description: "Bring walking shoes" });
  await repo.updatePlan(planId, {
    destination: { name: "Quito", latitude: 0, longitude: -78.5, country: "EC" },
  });
  await expect(
    new PlanRepository(outsider.client).updatePlan(planId, { title: "Not allowed" })
  ).rejects.toThrow();
  expect(await repo.fetchPlan("id", planId)).toMatchObject({
    title: "New trip title",
    description: "Bring walking shoes",
    destination: "Quito",
    latitude: 0,
    longitude: -78.5,
  });
  expect(await new PlanRepository(member.client).fetchPlan("id", planId)).toMatchObject({
    title: "New trip title",
  });
  await repo.updatePlan(planId, { description: "" });
  expect(await repo.fetchPlan("id", planId)).toMatchObject({
    description: null,
    destination: "Quito",
  });
  await repo.updatePlan(planId, { destination: { name: "Somewhere" } });
  expect(await repo.fetchPlan("id", planId)).toMatchObject({
    destination: "Somewhere",
    latitude: null,
    longitude: null,
  });
});
