import { fireEvent, render, screen } from "@testing-library/react";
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
vi.mock("@/modules/shell/LanguageSelect", () => ({ LanguageSelect: () => null }));
vi.mock("@/features/auth/services/signInWithPassword", () => ({ signInWithPassword: mocks.signIn }));

function renderLogin(nextPath: string | null = null) {
  return render(<LoginView nextPath={nextPath} />);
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

    expect(screen.getByLabelText(en.password, { exact: true })).toHaveAccessibleName(en.password);
    expect(screen.getByRole("link", { name: en.forgotPassword })).toHaveAttribute("href", "/forgot-password");
  });

  it("names the missing fields instead of signing in", async () => {
    renderLogin();
    fireEvent.click(screen.getByRole("button", { name: en.signIn }));
    expect(await screen.findByText(en.emailRequired)).toBeVisible();
    expect(screen.getByText(en.passwordRequired)).toBeVisible();
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("keeps sign-in pending through navigation", async () => {
    let finish: () => void = () => {};
    mocks.signIn.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      })
    );
    renderLogin("/p/plan-1");
    fillCredentials();

    fireEvent.click(screen.getByRole("button", { name: en.signIn }));
    await vi.waitFor(() => expect(mocks.signIn).toHaveBeenCalledTimes(1));

    const submitButton = screen.getByRole("button", { name: en.signIn });
    expect(submitButton).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText(en.signingIn)).toBeInTheDocument();

    finish();
    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/p/plan-1"));
    expect(mocks.refresh).toHaveBeenCalled();
    expect(submitButton).toHaveAttribute("aria-busy", "true");
  });

  it("allows another sign-in attempt after authentication fails", async () => {
    mocks.signIn.mockRejectedValueOnce(new Error("Authentication failed")).mockResolvedValue(undefined);
    renderLogin();
    fillCredentials();

    fireEvent.click(screen.getByRole("button", { name: en.signIn }));
    expect(await screen.findByRole("alert")).toHaveTextContent(en.signInError);
    expect(screen.getByRole("button", { name: en.signIn })).not.toHaveAttribute("aria-disabled");

    fireEvent.click(screen.getByRole("button", { name: en.signIn }));
    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/u"));
    expect(mocks.signIn).toHaveBeenCalledTimes(2);
  });
});
