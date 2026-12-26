import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AvatarMenu } from "./AvatarMenu";

const mocks = vi.hoisted(() => ({ signOut: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock("@/supabase/client", () => ({ supabase: { auth: { signOut: mocks.signOut } } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }) }));
vi.mock("@/modules/shell/AccountSettingsDialog/AccountSettingsDialog", () => ({
  AccountSettingsDialog: () => null,
}));

beforeEach(() => vi.clearAllMocks());

describe("AvatarMenu sign out", () => {
  it("ends only the current browser's session and removes its copies of trips", async () => {
    window.localStorage.setItem("turistar.trip.p1.me", "{}");
    mocks.signOut.mockResolvedValue({ error: null });
    render(
      <AvatarMenu displayName="Traveler" photoUrl={null} slug="traveler" email="traveler@example.test" />
    );
    fireEvent.click(screen.getByRole("button", { name: "Account menu" }));
    fireEvent.click(await screen.findByRole("button", { name: "Log out" }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/login"));
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(window.localStorage).toHaveLength(0);
  });

  it.each([
    ["returns an error", () => mocks.signOut.mockResolvedValue({ error: new Error("Network failure") })],
    ["throws", () => mocks.signOut.mockRejectedValue(new Error("Storage failure"))],
  ])("leaves for the login page when Supabase %s", async (_case, failSignOut) => {
    failSignOut();
    render(
      <AvatarMenu displayName="Traveler" photoUrl={null} slug="traveler" email="traveler@example.test" />
    );
    fireEvent.click(screen.getByRole("button", { name: "Account menu" }));
    fireEvent.click(await screen.findByRole("button", { name: "Log out" }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/login"));
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows local pending feedback and prevents duplicate sign-out requests", async () => {
    let resolve: (result: { error: null }) => void = () => {};
    mocks.signOut.mockReturnValue(
      new Promise((resolvePromise) => {
        resolve = resolvePromise;
      })
    );
    render(
      <AvatarMenu displayName="Traveler" photoUrl={null} slug="traveler" email="traveler@example.test" />
    );
    fireEvent.click(screen.getByRole("button", { name: "Account menu" }));
    const button = await screen.findByRole("button", { name: "Log out" });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Settings" })).toBeDisabled();
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
    await act(async () => resolve({ error: null }));
    expect(mocks.replace).toHaveBeenCalledWith("/login");
  });
});
