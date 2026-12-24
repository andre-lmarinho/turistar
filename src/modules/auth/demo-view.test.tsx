import { AuthSessionMissingError } from "@supabase/supabase-js";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { type ComponentProps, StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEMO_EMAIL } from "@/features/demo/lib/demo";
import en from "@/i18n/locales/en.json";
import pt from "@/i18n/locales/pt-BR.json";

import { DemoView } from "./demo-view";

const mocks = vi.hoisted(() => ({ signIn: vi.fn(), getUser: vi.fn(), refresh: vi.fn() }));

vi.unmock("@supabase/supabase-js");
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("@/ui/components/inputs/LanguageSelect", () => ({ LanguageSelect: () => null }));
vi.mock("@/features/auth/services/signInWithPassword", () => ({ signInWithPassword: mocks.signIn }));
vi.mock("@/supabase/client", () => ({ supabase: { auth: { getUser: mocks.getUser } } }));

function renderDemo(props: ComponentProps<typeof DemoView>, locale: "en" | "pt-BR" = "en") {
  return render(
    <StrictMode>
      <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : pt}>
        <DemoView {...props} />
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
    renderDemo({ status: "signed-out", autoStart: true });

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
    expect(mocks.signIn).toHaveBeenCalledOnce();
    expect(mocks.signIn).toHaveBeenCalledWith(expect.objectContaining({ email: DEMO_EMAIL }));
  });

  it("waits for a click when the page may not start by itself", async () => {
    renderDemo({ status: "signed-out", autoStart: false });
    expect(mocks.getUser).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: en.demoOpen }));
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
    expect(mocks.signIn).toHaveBeenCalledOnce();
  });

  it("keeps an account that signed in from another tab", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    renderDemo({ status: "signed-out", autoStart: true });

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("does not sign in when the current session cannot be checked", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: new Error("auth down") });
    renderDemo({ status: "signed-out", autoStart: true });

    expect(await screen.findByRole("alert")).toHaveTextContent(en.demoOpenError);
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it.each([
    ["en", en],
    ["pt-BR", pt],
  ] as const)("replaces an own account only after the explicit choice (%s)", async (locale, messages) => {
    renderDemo({ status: "own-account" }, locale);

    expect(screen.getByText(messages.demoOwnAccount)).toBeVisible();
    expect(screen.getByRole("link", { name: messages.demoKeepAccount })).toHaveAttribute("href", "/u");
    expect(mocks.signIn).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: messages.demoSwitchAccount }));
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
    expect(mocks.signIn).toHaveBeenCalledOnce();
  });

  it("shows a failed sign-in with a retry and a way back", async () => {
    mocks.signIn.mockRejectedValueOnce(new Error("sign-in failed"));
    renderDemo({ status: "signed-out", autoStart: true });

    expect(await screen.findByRole("alert")).toHaveTextContent(en.demoOpenError);
    expect(screen.getByRole("link", { name: en.backHome })).toHaveAttribute("href", "/");
    expect(mocks.refresh).not.toHaveBeenCalled();

    fireEvent.click(await screen.findByRole("button", { name: en.tryAgain }));
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
  });

  it("shows a missing trip with a retry and a way back", () => {
    renderDemo({ status: "unavailable" });

    expect(screen.getByRole("alert")).toHaveTextContent(en.demoOpenError);
    expect(screen.getByRole("link", { name: en.tryAgain })).toHaveAttribute("href", "/demo");
    expect(screen.getByRole("link", { name: en.backHome })).toHaveAttribute("href", "/");
  });
});
