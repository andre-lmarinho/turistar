import { cleanupFixtures, createPlan, signup } from "@tests/integration/supabase";
import { afterEach, expect, it } from "vitest";
import { PlanRepository } from "./PlanRepository";

afterEach(cleanupFixtures);

it("patches settings independently and prevents writes from outside the trip", async () => {
  const owner = await signup();
  const outsider = await signup();
  const planId = await createPlan(owner.client);
  const repo = new PlanRepository(owner.client);
  await repo.update({ planId, description: "Bring walking shoes" });
  await repo.update({
    planId,
    destination: { name: "Quito", latitude: 0, longitude: -78.5, country: "EC" },
  });
  await expect(new PlanRepository(outsider.client).update({ planId, description: null })).rejects.toThrow();
  expect(await repo.fetchPlanByIdWithMembers(planId)).toMatchObject({
    description: "Bring walking shoes",
    destinationName: "Quito",
    latitude: 0,
    longitude: -78.5,
  });
  await repo.update({ planId, description: null });
  expect(await repo.fetchPlanByIdWithMembers(planId)).toMatchObject({
    description: null,
    destinationName: "Quito",
  });
});
