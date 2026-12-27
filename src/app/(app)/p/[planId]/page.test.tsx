import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApplicationError } from "@/lib/errors";

import { joinedPlanPath, planPath } from "@/lib/urls/paths";

import PlannerPlanPage from "./page";

const mocks = vi.hoisted(() => ({ getPlannerExperience: vi.fn(), getViewer: vi.fn() }));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
  redirect: (path: string) => {
    throw new Error(`redirect to ${path}`);
  },
  useRouter: () => ({}),
}));
vi.mock("@/features/auth/lib/session", () => ({ getViewer: mocks.getViewer }));
vi.mock("@/supabase/server", () => ({ createSupabaseServerClient: () => ({}) }));
vi.mock("@/features/plan/services/PlanService", () => ({
  createPlanService: () => ({ getPlannerExperience: mocks.getPlannerExperience }),
}));
vi.mock("@/modules/planner/planner-view", () => ({ PlannerView: () => null }));

const open = (address = planPath("plan-1")) =>
  PlannerPlanPage({
    params: Promise.resolve({ planId: "plan-1" }),
    searchParams: Promise.resolve(Object.fromEntries(new URL(address, "https://turistar.test").searchParams)),
  });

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

  it("welcomes a person only when they arrive from an invite", async () => {
    mocks.getPlannerExperience.mockResolvedValue({ planId: "plan-1", title: "Rome" });

    const { rerender } = render(await open());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    rerender(await open(joinedPlanPath("plan-1")));
    expect(screen.getByRole("dialog", { name: "You are in the trip!" })).toBeInTheDocument();
  });

  it("does not present a failure as a missing plan", async () => {
    const error = new ApplicationError("INTERNAL_SERVER_ERROR", "Loading failed");
    mocks.getPlannerExperience.mockRejectedValue(error);
    await expect(open()).rejects.toBe(error);
  });
});
