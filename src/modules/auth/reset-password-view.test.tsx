import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "@/i18n/locales/en.json";

import { ResetPasswordView } from "./reset-password-view";

const mocks = vi.hoisted(() => ({
  exchange: vi.fn(),
  update: vi.fn(),
  params: new URLSearchParams("code=test"),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => mocks.params,
}));
vi.mock("@/ui/components/inputs/LanguageSelect", () => ({ LanguageSelect: () => null }));
vi.mock("@/features/auth/services/exchangeResetPasswordSession", () => ({
  exchangeResetPasswordSession: mocks.exchange,
}));
vi.mock("@/features/auth/services/updatePassword", () => ({ updatePassword: mocks.update }));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.params = new URLSearchParams("code=test");
});

describe("ResetPasswordView", () => {
  it("shows recovery options when the reset link is invalid", async () => {
    mocks.exchange.mockRejectedValue(new Error("Expired"));
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <ResetPasswordView nextPath="/u/profile" />
      </NextIntlClientProvider>
    );

    expect(await screen.findByText(en.invalidResetLink)).toBeVisible();

    expect(mocks.exchange).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: en.updatePassword })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: en.requestNewResetLink })).toHaveAttribute(
      "href",
      "/forgot-password?next=%2Fu%2Fprofile"
    );
  });

  it.each([true, false])("shows the correct result after password update (success=%s)", async (ok) => {
    if (!ok) mocks.update.mockRejectedValue(new Error("Internal update failure"));
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <ResetPasswordView nextPath={null} />
      </NextIntlClientProvider>
    );

    await waitFor(() => expect(screen.getByRole("button", { name: en.updatePassword })).toBeEnabled());
    fireEvent.change(screen.getByLabelText(en.newPassword), { target: { value: "safe-password" } });
    fireEvent.click(screen.getByRole("button", { name: en.updatePassword }));
    expect(await screen.findByText(ok ? en.passwordUpdated : en.resetPasswordError)).toBeVisible();

    expect(mocks.exchange).toHaveBeenCalledTimes(1);
    if (ok) {
      expect(screen.queryByRole("button", { name: en.updatePassword })).not.toBeInTheDocument();
      await waitFor(() => expect(screen.getByText(en.passwordUpdated)).toHaveFocus());
    }
  });
});
