import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "@/i18n/locales/en.json";

import { ForgotPasswordView } from "./forgot-password-view";

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
}));

vi.mock("@/ui/components/inputs/LanguageSelect", () => ({ LanguageSelect: () => null }));
vi.mock("@/features/auth/services/sendResetPasswordEmail", () => ({ sendResetPasswordEmail: mocks.send }));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.send.mockResolvedValue(undefined);
});

describe("ForgotPasswordView", () => {
  it("validates the email and confirms when a reset link is sent", async () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <ForgotPasswordView nextPath={null} />
      </NextIntlClientProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: en.sendResetLink }));
    expect(await screen.findByText(en.emailRequired)).toBeVisible();
    fireEvent.change(screen.getByLabelText(en.email), { target: { value: "test@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: en.sendResetLink }));
    expect(await screen.findByText(en.resetEmailSent)).toBeVisible();

    expect(mocks.send).toHaveBeenCalledExactlyOnceWith("test@example.com", null);
  });

  it("shows a translated error instead of a raw service message", async () => {
    mocks.send.mockRejectedValue(new Error("Internal service error"));
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <ForgotPasswordView nextPath={null} />
      </NextIntlClientProvider>
    );

    fireEvent.change(screen.getByLabelText(en.email), { target: { value: "test@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: en.sendResetLink }));

    expect(await screen.findByText(en.resetEmailError)).toBeVisible();
    expect(screen.queryByText("Internal service error")).not.toBeInTheDocument();
  });

  it("passes the next page on to the reset email", async () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <ForgotPasswordView nextPath="/p/plan-1?mode=map" />
      </NextIntlClientProvider>
    );

    fireEvent.change(screen.getByLabelText(en.email), { target: { value: "test@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: en.sendResetLink }));

    await screen.findByText(en.resetEmailSent);
    expect(mocks.send).toHaveBeenCalledWith("test@example.com", "/p/plan-1?mode=map");
  });
});
