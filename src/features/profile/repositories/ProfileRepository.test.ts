import { buildTableMock, SUPABASE_ERRORS } from "@tests/utils/supabase";
import { expect, it } from "vitest";

import { ProfileRepository } from "./ProfileRepository";

const update = { displayName: "Grace", slug: "grace" };

it("reports a taken username as a conflict", async () => {
  const { supabase } = buildTableMock("profiles", { data: null, error: SUPABASE_ERRORS.CONFLICT });
  await expect(new ProfileRepository(supabase).updateProfile("user-1", update)).rejects.toMatchObject({
    code: "CONFLICT",
  });
});

it("reports any other failure as a server error", async () => {
  const { supabase } = buildTableMock("profiles", { data: null, error: SUPABASE_ERRORS.NETWORK });
  await expect(new ProfileRepository(supabase).updateProfile("user-1", update)).rejects.toMatchObject({
    code: "INTERNAL_SERVER_ERROR",
  });
});
