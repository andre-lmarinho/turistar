import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "@/i18n/locales/en.json";

import { LoginView } from "./login-view";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));
vi.mock("@/modules/auth/components/LanguageSelect", () => ({ LanguageSelect: () => null }));
vi.mock("@/features/auth/handlers/signInWithPassword", () => ({ signInWithPassword: mocks.signIn }));

function renderLogin() {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <LoginView resolveProfile={vi.fn(async () => "profile")} />
    </NextIntlClientProvider>
  );
}

function fillCredentials() {
  fireEvent.change(screen.getByLabelText(en.email), { target: { value: "test@example.com" } });
  fireEvent.change(screen.getByLabelText(en.password, { exact: true }), {
    target: { value: "safe-password" },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("LoginView", () => {
  it("keeps password recovery separate from the password field label", () => {
    renderLogin();

    expect(screen.getByRole("main")).toHaveAttribute("tabindex", "-1");
    expect(screen.getByLabelText(en.password, { exact: true })).toHaveAccessibleName(en.password);
    expect(screen.getByRole("link", { name: en.forgotPassword })).toHaveAttribute("href", "/forgot-password");
  });

  it("keeps sign-in pending through navigation", async () => {
    let finish: (result: { slug: string }) => void = () => {};
    mocks.signIn.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    renderLogin();
    fillCredentials();

    fireEvent.click(screen.getByRole("button", { name: en.signIn }));
    await vi.waitFor(() => expect(mocks.signIn).toHaveBeenCalledTimes(1));

    const submitButton = screen.getByRole("button", { name: en.signIn });
    expect(submitButton).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText(en.signingIn)).toBeInTheDocument();

    finish({ slug: "profile" });
    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/u/profile"));
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("allows another sign-in attempt after authentication fails", async () => {
    mocks.signIn
      .mockRejectedValueOnce(new Error("Authentication failed"))
      .mockResolvedValue({ slug: "profile" });
    renderLogin();
    fillCredentials();

    fireEvent.click(screen.getByRole("button", { name: en.signIn }));
    expect(await screen.findByRole("alert")).toHaveTextContent(en.signInError);
    expect(screen.getByRole("button", { name: en.signIn })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: en.signIn }));
    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/u/profile"));
    expect(mocks.signIn).toHaveBeenCalledTimes(2);
  });
});
