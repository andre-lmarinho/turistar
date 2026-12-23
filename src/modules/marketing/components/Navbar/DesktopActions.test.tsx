import { act, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { DesktopActions } from "./DesktopActions";

type AuthListener = (event: string, session: object | null) => void;
const auth = vi.hoisted(() => ({ onChange: null as AuthListener | null, unsubscribe: vi.fn() }));
vi.mock("@/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: (listener: AuthListener) => {
        auth.onChange = listener;
        return { data: { subscription: { unsubscribe: auth.unsubscribe } } };
      },
    },
  },
}));

const plannerLink = () => screen.queryByRole("link", { name: "Go to Planner" });
const loginLink = () => screen.queryByRole("link", { name: "Log in" });

beforeEach(() => {
  auth.unsubscribe.mockReset();
});

it("holds the place of the actions until the session is known", () => {
  render(<DesktopActions />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
  expect(loginLink()).toBeNull();
  expect(plannerLink()).toBeNull();
});

it("follows the session, from sign-in to sign-out", () => {
  const { unmount } = render(<DesktopActions />);
  act(() => auth.onChange?.("INITIAL_SESSION", { user: { id: "user-1" } }));
  expect(plannerLink()).toHaveAttribute("href", "/u");
  expect(loginLink()).toBeNull();

  act(() => auth.onChange?.("SIGNED_OUT", null));
  expect(loginLink()).toHaveAttribute("href", "/login");
  expect(plannerLink()).toBeNull();

  unmount();
  expect(auth.unsubscribe).toHaveBeenCalledOnce();
});
