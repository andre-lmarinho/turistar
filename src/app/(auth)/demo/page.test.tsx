import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEMO_EMAIL, DEMO_TRIP_ID } from "@/features/demo/lib/demo";

import DemoRoute, { generateMetadata } from "./page";

const mocks = vi.hoisted(() => ({
  getViewer: vi.fn(),
  headers: vi.fn(),
  reset: vi.fn(),
  fetchPlanIdentity: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("next/navigation", () => ({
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
vi.mock("@/modules/auth/demo-view", () => ({ DemoView: () => null }));

const CHROME = "Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0.0.0 Safari/537.36";
const CLICK = { "sec-fetch-user": "?1", "user-agent": CHROME };
// Safari does not send Sec-Fetch-User.
const SAFARI_CLICK = {
  "sec-fetch-mode": "navigate",
  "sec-fetch-site": "same-origin",
  "user-agent":
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) Version/18.5 Mobile/15E148 Safari/604.1",
};

describe("DemoRoute", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getViewer.mockResolvedValue({ id: "demo", email: DEMO_EMAIL });
    mocks.headers.mockResolvedValue(new Headers(CLICK));
    mocks.fetchPlanIdentity.mockResolvedValue({ id: DEMO_TRIP_ID, ownerId: "demo" });
  });

  it("stays out of search results", async () => {
    expect(await generateMetadata()).toMatchObject({ robots: { index: false } });
  });

  it.each([
    ["starts for a visitor who clicked", CLICK, true],
    ["starts for a Safari visitor who clicked on this site", SAFARI_CLICK, true],
    [
      "waits for a Safari visitor from another site",
      { ...SAFARI_CLICK, "sec-fetch-site": "cross-site" },
      false,
    ],
    ["waits on a refresh of the open page", { ...SAFARI_CLICK, "sec-fetch-mode": "cors" }, false],
    ["waits on a prefetch", { ...CLICK, "sec-purpose": "prefetch;prerender" }, false],
    ["waits for a crawler", { ...CLICK, "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" }, false],
    ["waits for a crawler Next.js does not list", { ...CLICK, "user-agent": "HeadlessChrome/140.0" }, false],
    ["waits when no person started the navigation", { "user-agent": CHROME }, false],
  ])("%s", async (_name, requestHeaders, autoStart) => {
    mocks.getViewer.mockResolvedValue(null);
    mocks.headers.mockResolvedValue(new Headers(requestHeaders));

    expect((await DemoRoute()).props).toEqual({ status: "signed-out", autoStart });
    expect(mocks.reset).not.toHaveBeenCalled();
  });

  it("offers a choice to a person signed in to their own account", async () => {
    mocks.getViewer.mockResolvedValue({ id: "user-1", email: "ana@example.test" });

    expect((await DemoRoute()).props).toEqual({ status: "own-account" });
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

  it("logs a failed lookup and opens the dashboard", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.fetchPlanIdentity.mockRejectedValue(new Error("db down"));
    await expect(DemoRoute()).rejects.toThrow(/^redirect to \/u$/);
    expect(logged).toHaveBeenCalled();
  });
});
