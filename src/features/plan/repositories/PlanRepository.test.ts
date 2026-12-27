import { buildRpcMock } from "@tests/utils/supabase";
import { describe, expect, it } from "vitest";

import { PlanRepository } from "./PlanRepository";

describe("PlanRepository", () => {
  it("reports a failed dashboard query instead of showing no plans", async () => {
    const { supabase } = buildRpcMock("get_user_plan_summaries", {
      data: null,
      error: new Error("Unavailable"),
    });

    await expect(new PlanRepository(supabase).fetchPlanSummaries()).rejects.toThrow("fetchPlanSummaries");
  });
});
