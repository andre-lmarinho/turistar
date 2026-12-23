import { render } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_POSTHUG_PROJECT_TOKEN = "test-token";
  const calls: string[] = [];
  const posthog = {
    __loaded: false,
    init: vi.fn(() => {
      calls.push("init");
      posthog.__loaded = true;
    }),
    capture: vi.fn((event: string) => {
      calls.push(posthog.__loaded ? event : `${event}:before-init`);
    }),
    userState: "anonymous",
    get_property: vi.fn(() => posthog.userState),
    identify: vi.fn(() => {
      posthog.userState = "identified";
    }),
    reset: vi.fn(() => {
      posthog.userState = "anonymous";
    }),
  };
  type AuthListener = (event: string, session: { user: { id: string; email: string } } | null) => void;
  const auth = { onChange: (() => {}) as AuthListener };
  return { auth, calls, posthog, pathname: "/" };
});

vi.mock("posthog-js", () => ({ default: mocks.posthog }));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));
vi.mock("@/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: (listener: typeof mocks.auth.onChange) => {
        mocks.auth.onChange = listener;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
    },
  },
}));

import { PostHogProvider } from "./PostHogProvider";

function pageviews() {
  return mocks.calls.filter((call) => call.startsWith("$pageview"));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.calls.length = 0;
  mocks.posthog.__loaded = false;
  mocks.posthog.userState = "anonymous";
  mocks.pathname = "/";
  window.localStorage.clear();
});

it("initializes PostHog before the initial homepage pageview", () => {
  render(<PostHogProvider>content</PostHogProvider>);

  expect(mocks.calls[0]).toBe("init");
  expect(mocks.posthog.init).toHaveBeenCalledTimes(1);
  expect(mocks.posthog.init).toHaveBeenCalledWith(
    "test-token",
    expect.objectContaining({ capture_pageview: false, capture_pageleave: true })
  );
  expect(pageviews()).toEqual(["$pageview"]);
  expect(mocks.posthog.capture).toHaveBeenCalledWith("$pageview", { page_group: "auth_home" });
});

it("captures one pageview per route change without another initialization", () => {
  const { rerender } = render(<PostHogProvider>content</PostHogProvider>);
  mocks.pathname = "/u/traveler";
  rerender(<PostHogProvider>content</PostHogProvider>);

  expect(mocks.posthog.init).toHaveBeenCalledTimes(1);
  expect(pageviews()).toEqual(["$pageview", "$pageview"]);
  expect(mocks.posthog.capture).toHaveBeenLastCalledWith("$pageview", { page_group: "planner" });
});

it("initializes once before any capture in Strict Mode", () => {
  render(
    <StrictMode>
      <PostHogProvider>content</PostHogProvider>
    </StrictMode>
  );

  expect(mocks.calls[0]).toBe("init");
  expect(mocks.posthog.init).toHaveBeenCalledTimes(1);
  expect(mocks.calls).not.toContain("$pageview:before-init");
});

it("keeps the anonymous startup session so the recording includes the landing pageview", () => {
  render(<PostHogProvider>content</PostHogProvider>);
  mocks.auth.onChange("INITIAL_SESSION", null);

  expect(mocks.posthog.reset).not.toHaveBeenCalled();
  expect(pageviews()).toEqual(["$pageview"]);
});

it("identifies the account and resets the identity once on sign-out", () => {
  render(<PostHogProvider>content</PostHogProvider>);
  mocks.auth.onChange("INITIAL_SESSION", { user: { id: "user-1", email: "traveler@example.com" } });
  expect(mocks.posthog.identify).toHaveBeenCalledWith("user-1", { is_demo: false });

  mocks.auth.onChange("SIGNED_OUT", null);
  mocks.auth.onChange("SIGNED_OUT", null);
  expect(mocks.posthog.reset).toHaveBeenCalledTimes(1);
});

it("skips initialization and capture when analytics is disabled", () => {
  window.localStorage.setItem("turistar.analytics.disabled", "1");

  render(<PostHogProvider>content</PostHogProvider>);

  expect(mocks.posthog.init).not.toHaveBeenCalled();
  expect(mocks.posthog.capture).not.toHaveBeenCalled();
});
