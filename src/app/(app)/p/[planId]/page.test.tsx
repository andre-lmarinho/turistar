import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApplicationError } from "@/lib/errors";

import PlannerPlanPage from "./page";

const mocks = vi.hoisted(() => ({ getPlannerExperience: vi.fn(), getViewer: vi.fn() }));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
  redirect: (path: string) => {
    throw new Error(`redirect to ${path}`);
  },
}));
vi.mock("@/features/auth/lib/session", () => ({ getViewer: mocks.getViewer }));
vi.mock("@/supabase/server", () => ({ createSupabaseServerClient: () => ({}) }));
vi.mock("@/features/plan/services/PlanService", () => ({
  createPlanService: () => ({ getPlannerExperience: mocks.getPlannerExperience }),
}));
vi.mock("@/modules/planner/planner-view", () => ({ PlannerView: () => null }));

const open = () => PlannerPlanPage({ params: Promise.resolve({ planId: "plan-1" }) });

describe("PlannerPlanPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getViewer.mockResolvedValue({ id: "user-1", email: null });
  });

  it("sends a signed-out visitor to log in and then back to the plan", async () => {
    mocks.getViewer.mockResolvedValue(null);
    await expect(open()).rejects.toThrow("redirect to /login?next=%2Fp%2Fplan-1");
    expect(mocks.getPlannerExperience).not.toHaveBeenCalled();
  });

  it.each(["NOT_FOUND", "FORBIDDEN"] as const)("conceals a %s plan as not found", async (code) => {
    mocks.getPlannerExperience.mockRejectedValue(new ApplicationError(code, "Unavailable"));
    await expect(open()).rejects.toThrow("not found");
  });

  it("does not present a failure as a missing plan", async () => {
    const error = new ApplicationError("INTERNAL_SERVER_ERROR", "Loading failed");
    mocks.getPlannerExperience.mockRejectedValue(error);
    await expect(open()).rejects.toBe(error);
  });
});
