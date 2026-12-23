import { buildRpcMock, buildTableMock } from "@tests/utils/supabase";
import { describe, expect, it } from "vitest";

import { PlanRepository } from "./PlanRepository";

describe("PlanRepository", () => {
  it.each(["id", "public_slug"] as const)("finds a plan with its members by %s", async (column) => {
    const { supabase, chain } = buildTableMock("plans", {
      data: {
        id: "plan-1",
        title: "Trip",
        user_id: "owner-1",
        start_date: "2024-01-01",
        end_date: "2024-01-05",
        destination_name: "Berlin",
        description: null,
        latitude: 52.5,
        longitude: 13.4,
        plan_members: [{ user_id: "member-1", tier: "admin" }],
      },
      error: null,
    });

    await expect(new PlanRepository(supabase).fetchPlan(column, "value")).resolves.toEqual({
      id: "plan-1",
      title: "Trip",
      ownerId: "owner-1",
      startDate: "2024-01-01",
      endDate: "2024-01-05",
      destination: "Berlin",
      description: null,
      latitude: 52.5,
      longitude: 13.4,
      members: [{ userId: "member-1", tier: "admin" }],
    });
    expect(chain.eq).toHaveBeenCalledWith(column, "value");
  });

  it("clears stored coordinates when the destination is free text", async () => {
    const { supabase, chain } = buildTableMock("plans", { data: { id: "plan-1" }, error: null });

    await new PlanRepository(supabase).updatePlan("plan-1", { destination: { name: "Somewhere" } });

    expect(chain.update).toHaveBeenCalledWith({
      destination_name: "Somewhere",
      destination_country: null,
      latitude: null,
      longitude: null,
    });
  });

  it("changes only the given fields and stores a blank description as none", async () => {
    const { supabase, chain } = buildTableMock("plans", { data: { id: "plan-1" }, error: null });

    await new PlanRepository(supabase).updatePlan("plan-1", { description: "" });

    expect(chain.update).toHaveBeenCalledWith({ description: null });
  });

  it("reports a failed dashboard query instead of showing no plans", async () => {
    const { supabase } = buildRpcMock("get_user_plan_summaries", {
      data: null,
      error: new Error("Unavailable"),
    });

    await expect(new PlanRepository(supabase).fetchPlanSummaries()).rejects.toThrow("fetchPlanSummaries");
  });
});
