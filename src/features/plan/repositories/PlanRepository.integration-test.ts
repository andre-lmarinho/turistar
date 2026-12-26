import { cleanupFixtures, createPlan, signup } from "@tests/integration/supabase";
import { afterEach, expect, it } from "vitest";
import { PlanRepository } from "./PlanRepository";

afterEach(cleanupFixtures);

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
