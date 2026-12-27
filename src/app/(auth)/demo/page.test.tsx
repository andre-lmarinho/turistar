import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEMO_EMAIL, DEMO_TRIP_ID } from "@/features/demo/lib/demo";

import DemoRoute, { generateMetadata } from "./page";

const mocks = vi.hoisted(() => ({
  getViewer: vi.fn(),
  reset: vi.fn(),
  fetchPlanIdentity: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
  redirect: (path: string) => {
    throw new Error(`redirect to ${path}`);
  },
}));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/features/auth/lib/session", () => ({ getViewer: mocks.getViewer }));
vi.mock("@/features/demo/services/resetDemoIfStale", () => ({ resetDemoIfStale: mocks.reset }));
vi.mock("@/features/plan/repositories/PlanRepository", () => ({
  PlanRepository: class {
    fetchPlanIdentity = mocks.fetchPlanIdentity;
  },
}));
vi.mock("@/supabase/server", () => ({ createSupabaseServerClient: () => ({}) }));
vi.mock("@/modules/auth/demo-view", () => ({
  DemoView: ({ ownAccount }: { ownAccount: boolean }) => <p>{ownAccount ? "own account" : "no account"}</p>,
}));

describe("DemoRoute", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("OFFICIAL_INSTANCE", "true");
    mocks.getViewer.mockResolvedValue({ id: "demo", email: DEMO_EMAIL });
    mocks.fetchPlanIdentity.mockResolvedValue({ id: DEMO_TRIP_ID, ownerId: "demo" });
  });

  afterEach(() => vi.unstubAllEnvs());

  it("does not exist on a self-hosted instance", async () => {
    vi.stubEnv("OFFICIAL_INSTANCE", undefined);
    await expect(DemoRoute()).rejects.toThrow("not found");
  });

  it("stays out of search results", async () => {
    expect(await generateMetadata()).toMatchObject({ robots: { index: false } });
  });

  it.each([
    ["a signed-out visitor", null, "no account"],
    ["a person signed in to their own account", { id: "user-1", email: "ana@example.test" }, "own account"],
  ])("leaves the demo account alone for %s", async (_name, viewer, offer) => {
    mocks.getViewer.mockResolvedValue(viewer);

    render(await DemoRoute());

    expect(screen.getByText(offer)).toBeInTheDocument();
    expect(mocks.reset).not.toHaveBeenCalled();
  });

  it("finishes the reset before it looks up and opens the trip", async () => {
    let finishReset: () => void = () => {};
    mocks.reset.mockReturnValue(
      new Promise<void>((resolve) => {
        finishReset = resolve;
      })
    );
    const opened = expect(DemoRoute()).rejects.toThrow(`redirect to /p/${DEMO_TRIP_ID}`);
    await vi.waitFor(() => expect(mocks.reset).toHaveBeenCalledOnce());
    expect(mocks.fetchPlanIdentity).not.toHaveBeenCalled();

    finishReset();
    await opened;
  });

  it("opens the dashboard when a visitor deleted the trip", async () => {
    mocks.fetchPlanIdentity.mockResolvedValue(null);
    await expect(DemoRoute()).rejects.toThrow(/^redirect to \/u$/);
  });
});
