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
