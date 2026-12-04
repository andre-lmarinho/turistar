import { cleanupFixtures, createPlan, signup } from "@tests/integration/supabase";
import { afterEach, expect, it } from "vitest";
import { PlanRepository } from "./PlanRepository";

afterEach(cleanupFixtures);

it("patches settings independently and prevents writes from outside the trip", async () => {
  const owner = await signup();
  const member = await signup();
  const outsider = await signup();
  const planId = await createPlan(owner.client);
  const memberEmail = member.data.user?.email;
  if (!memberEmail) throw new Error("Member fixture signup returned no email.");
  const { error: addMemberError } = await owner.client.rpc("add_plan_member_by_email", {
    _plan_id: planId,
    _email: memberEmail,
    _tier: "member",
  });
  if (addMemberError) throw new Error(`Member fixture setup failed: ${addMemberError.message}`);

  await new PlanRepository(member.client).update({
    planId,
    title: "Renamed by member",
    description: "Member notes",
    destination: { name: "Member destination", latitude: 0, longitude: 12, country: "EC" },
  });

  const repo = new PlanRepository(owner.client);
  expect(await repo.fetchPlanByIdWithMembers(planId)).toMatchObject({
    title: "Renamed by member",
    description: "Member notes",
    destinationName: "Member destination",
    latitude: 0,
    longitude: 12,
  });
  await repo.update({ planId, title: "New trip title" });
  await repo.update({ planId, description: "Bring walking shoes" });
  await repo.update({
    planId,
    destination: { name: "Quito", latitude: 0, longitude: -78.5, country: "EC" },
  });
  await expect(
    new PlanRepository(outsider.client).update({ planId, title: "Not allowed" })
  ).rejects.toThrow();
  expect(await repo.fetchPlanByIdWithMembers(planId)).toMatchObject({
    title: "New trip title",
    description: "Bring walking shoes",
    destinationName: "Quito",
    latitude: 0,
    longitude: -78.5,
  });
  expect(await new PlanRepository(member.client).fetchPlanByIdWithMembers(planId)).toMatchObject({
    title: "New trip title",
  });
  await repo.update({ planId, description: null });
  expect(await repo.fetchPlanByIdWithMembers(planId)).toMatchObject({
    description: null,
    destinationName: "Quito",
  });
});
