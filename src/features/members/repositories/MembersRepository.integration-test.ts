import { cleanupFixtures, createPlan, signup } from "@tests/integration/supabase";
import { afterEach, expect, it } from "vitest";

import { MembersRepository } from "./MembersRepository";

afterEach(cleanupFixtures);

// The SQL function has no dedicated code, so the repository depends on its text.
it("reports an invited email that has no account", async () => {
  const { client } = await signup();
  const planId = await createPlan(client);

  await expect(
    new MembersRepository(client).addMemberByEmail(planId, "no-account@example.test", "member")
  ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
});

it("keeps the last admin, and does not tell clients how many admins a plan has", async () => {
  const { client, data } = await signup();
  if (!data.user) throw new Error("Fixture signup failed.");
  const planId = await createPlan(client);

  const count = await client.rpc("plan_admin_count", { _plan_id: planId });
  expect(count.error?.code).toBe("42501");

  const leave = await client.rpc("leave_plan", { _plan_id: planId });
  expect(leave.error?.message).toContain("at least one admin");
});
