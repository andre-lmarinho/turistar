import { AuthApiError, AuthSessionMissingError } from "@supabase/supabase-js";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEMO_EMAIL } from "@/features/demo/lib/demo";
import en from "@/i18n/locales/en.json";

import { DemoView } from "./demo-view";

const mocks = vi.hoisted(() => ({ signIn: vi.fn(), getUser: vi.fn(), refresh: vi.fn() }));

vi.unmock("@supabase/supabase-js");
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("@/ui/components/inputs/LanguageSelect", () => ({ LanguageSelect: () => null }));
vi.mock("@/features/auth/services/signInWithPassword", () => ({ signInWithPassword: mocks.signIn }));
vi.mock("@/supabase/client", () => ({ supabase: { auth: { getUser: mocks.getUser } } }));

function renderDemo({ ownAccount }: { ownAccount: boolean }) {
  return render(
    <StrictMode>
      <NextIntlClientProvider locale="en" messages={en}>
        <DemoView ownAccount={ownAccount} />
      </NextIntlClientProvider>
    </StrictMode>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: null }, error: new AuthSessionMissingError() });
});

describe("DemoView", () => {
  it("signs a visitor in once and reloads the route, which opens the trip", async () => {
    renderDemo({ ownAccount: false });

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
    expect(mocks.signIn).toHaveBeenCalledOnce();
    expect(mocks.signIn).toHaveBeenCalledWith(expect.objectContaining({ email: DEMO_EMAIL }));
  });

  it("keeps an account that signed in from another tab", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    renderDemo({ ownAccount: false });

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("signs in over the leftover session of a deleted account", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: new AuthApiError("User not found", 403, "user_not_found"),
    });
    renderDemo({ ownAccount: false });

    await waitFor(() => expect(mocks.signIn).toHaveBeenCalledOnce());
  });

  it("does not sign in when the current session cannot be checked", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: new Error("auth down") });
    renderDemo({ ownAccount: false });

    expect(await screen.findByRole("alert")).toHaveTextContent(en.demoOpenError);
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("replaces an own account only after the explicit choice", async () => {
    renderDemo({ ownAccount: true });

    expect(screen.getByText(en.demoOwnAccount)).toBeVisible();
    expect(screen.getByRole("link", { name: en.demoKeepAccount })).toHaveAttribute("href", "/u");
    expect(mocks.signIn).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: en.demoSwitchAccount }));
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
    expect(mocks.signIn).toHaveBeenCalledOnce();
  });

  it("shows a failed sign-in with a retry and a way back", async () => {
    mocks.signIn.mockRejectedValueOnce(new Error("sign-in failed"));
    renderDemo({ ownAccount: false });

    expect(await screen.findByRole("alert")).toHaveTextContent(en.demoOpenError);
    expect(screen.getByRole("link", { name: en.backHome })).toHaveAttribute("href", "/");
    expect(mocks.refresh).not.toHaveBeenCalled();

    const retry = screen.getByRole("button", { name: en.tryAgain });
    await waitFor(() => expect(retry).toBeEnabled());
    fireEvent.click(retry);
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
  });
});
