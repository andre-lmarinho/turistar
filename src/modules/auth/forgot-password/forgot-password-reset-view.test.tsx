import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "@/i18n/locales/en.json";

import { ResetPasswordView } from "./forgot-password-reset-view";

const mocks = vi.hoisted(() => ({
  exchange: vi.fn(),
  update: vi.fn(),
  params: new URLSearchParams("code=test"),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => mocks.params,
}));
vi.mock("@/modules/auth/components/LanguageSelect", () => ({ LanguageSelect: () => null }));
vi.mock("@/features/auth/handlers/exchangeResetPasswordSession", () => ({
  exchangeResetPasswordSession: mocks.exchange,
}));
vi.mock("@/features/auth/handlers/updatePassword", () => ({ updatePassword: mocks.update }));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.params = new URLSearchParams("code=test");
  mocks.exchange.mockResolvedValue({ status: "ready" });
  mocks.update.mockResolvedValue({ ok: true });
});

describe("ResetPasswordView", () => {
  it("shows recovery options when the reset link is invalid", async () => {
    mocks.exchange.mockResolvedValue({ status: "error", error: new Error("Expired") });
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <ResetPasswordView />
      </NextIntlClientProvider>
    );

    expect(await screen.findByText(en.invalidResetLink)).toBeVisible();

    expect(mocks.exchange).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: en.updatePassword })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: en.requestNewResetLink })).toHaveAttribute(
      "href",
      "/forgot-password"
    );
  });

  it.each([true, false])("shows the correct result after password update (success=%s)", async (ok) => {
    mocks.update.mockResolvedValue({ ok, error: new Error("Internal update failure") });
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <ResetPasswordView />
      </NextIntlClientProvider>
    );

    await waitFor(() => expect(screen.getByRole("button", { name: en.updatePassword })).toBeEnabled());
    fireEvent.change(screen.getByLabelText(en.newPassword), { target: { value: "safe-password" } });
    fireEvent.click(screen.getByRole("button", { name: en.updatePassword }));
    expect(await screen.findByText(ok ? en.passwordUpdated : en.resetPasswordError)).toBeVisible();

    expect(screen.getByText(ok ? en.passwordUpdated : en.resetPasswordError)).toBeVisible();
    expect(mocks.exchange).toHaveBeenCalledTimes(1);
    if (ok) {
      expect(screen.queryByRole("button", { name: en.updatePassword })).not.toBeInTheDocument();
      // The message appears before the effect that moves focus to it.
      await waitFor(() => expect(screen.getByText(en.passwordUpdated)).toHaveFocus());
    }
  });

  it("offers a new reset link when session exchange rejects", async () => {
    mocks.exchange.mockRejectedValue(new Error("Network unavailable"));
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <ResetPasswordView nextPath="/u/profile" />
      </NextIntlClientProvider>
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(en.invalidResetLink);
    expect(screen.getByRole("link", { name: en.requestNewResetLink })).toHaveAttribute(
      "href",
      "/forgot-password?next=%2Fu%2Fprofile"
    );
    expect(screen.queryByLabelText(en.newPassword)).not.toBeInTheDocument();
  });
});
