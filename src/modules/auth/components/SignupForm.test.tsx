import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "@/i18n/locales/en.json";
import pt from "@/i18n/locales/pt-BR.json";

import { SignupForm } from "./SignupForm";

const mocks = vi.hoisted(() => ({
  demoSignIn: vi.fn(),
  register: vi.fn(),
  available: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));
vi.mock("@/modules/auth/components/LanguageSelect", () => ({ LanguageSelect: () => null }));
vi.mock("@/features/demo/lib/demoSignIn", () => ({ demoSignIn: mocks.demoSignIn }));
vi.mock("@/features/auth/handlers/registerWithPassword", () => ({ registerWithPassword: mocks.register }));
vi.mock("@/trpc/react", () => ({
  trpc: { useUtils: () => ({ public: { profile: { availability: { fetch: mocks.available } } } }) },
}));

function localized(children: ReactNode, locale: "en" | "pt-BR" = "en") {
  return (
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : pt}>
      {children}
    </NextIntlClientProvider>
  );
}

function renderSignup(locale: "en" | "pt-BR" = "en") {
  return render(localized(<SignupForm finalizeProfile={vi.fn(async () => "profile")} />, locale));
}

function fillSignup(locale: typeof en | typeof pt = en) {
  if (!screen.queryByLabelText(locale.username)) {
    fireEvent.click(screen.getByRole("button", { name: locale.createAccount }));
  }
  fireEvent.change(screen.getByLabelText(locale.username), { target: { value: "new-user" } });
  fireEvent.change(screen.getByLabelText(locale.email), { target: { value: "test@example.com" } });
  fireEvent.change(screen.getByPlaceholderText(locale.createPasswordPlaceholder), {
    target: { value: "safe-password" },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.available.mockResolvedValue({ available: true });
  mocks.register.mockResolvedValue({ status: "signed-in", slug: "profile" });
  mocks.demoSignIn.mockResolvedValue("demo");
});

describe("SignupForm", () => {
  it("shows confirmation and preserves the terms links after registration", async () => {
    mocks.register.mockResolvedValue({ status: "needs-confirmation" });
    renderSignup();
    fillSignup();
    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));

    expect(await screen.findByText(en.signupConfirmation)).toBeVisible();
    expect(screen.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
  });

  it("opens the registration form and returns focus to the choice on Back", async () => {
    renderSignup();

    expect(screen.queryByLabelText(en.username)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));
    await waitFor(() => expect(screen.getByLabelText(en.username)).toHaveFocus());
    fireEvent.click(screen.getByRole("button", { name: en.back }));

    expect(screen.getByRole("button", { name: en.createAccount })).toHaveFocus();
    expect(screen.getByRole("button", { name: en.exploreDemo })).toBeEnabled();
  });

  it("starts one demo sign-in and keeps both choices pending until navigation", async () => {
    let resolveSignIn: (slug: string) => void = () => {};
    mocks.demoSignIn.mockReturnValue(
      new Promise<string>((resolve) => {
        resolveSignIn = resolve;
      })
    );
    renderSignup();

    const demoButton = screen.getByRole("button", { name: en.exploreDemo });
    fireEvent.click(demoButton);
    fireEvent.click(demoButton);

    expect(mocks.demoSignIn).toHaveBeenCalledTimes(1);
    expect(demoButton).toHaveAttribute("aria-disabled", "true");
    expect(demoButton).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: en.createAccount })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText(en.openingDemo)).toBeInTheDocument();

    resolveSignIn("demo");
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/u/demo"));
  });

  it("restores the demo button and reports a translated error when sign-in fails", async () => {
    mocks.demoSignIn.mockRejectedValue(new Error("demo sign-in failed"));
    renderSignup();

    fireEvent.click(screen.getByRole("button", { name: en.exploreDemo }));

    expect(await screen.findByRole("alert")).toHaveTextContent(en.signInError);
    expect(screen.getByRole("button", { name: en.exploreDemo })).toBeEnabled();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("lets users correct a taken username before submitting", async () => {
    mocks.available.mockResolvedValueOnce({ available: false });
    mocks.register.mockResolvedValue({ status: "needs-confirmation" });
    renderSignup();
    fillSignup();

    fireEvent.blur(screen.getByLabelText(en.username));
    expect(await screen.findByText(en.usernameTaken)).toBeVisible();

    fireEvent.change(screen.getByLabelText(en.username), { target: { value: "other-user" } });
    expect(screen.queryByText(en.usernameTaken)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));

    expect(await screen.findByText(en.signupConfirmation)).toBeVisible();
    expect(mocks.register).toHaveBeenCalledWith(expect.objectContaining({ username: "other-user" }));
    expect(screen.queryByRole("button", { name: en.exploreDemo })).not.toBeInTheDocument();
  });

  it("retries a failed username check without losing valid input", async () => {
    mocks.available.mockRejectedValueOnce(new Error("Availability request failed"));
    mocks.register.mockResolvedValue({ status: "needs-confirmation" });
    renderSignup();
    fillSignup();

    fireEvent.blur(screen.getByLabelText(en.username));
    expect(await screen.findByText(en.usernameCheckFailed)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));

    expect(await screen.findByText(en.signupConfirmation)).toBeVisible();
    expect(mocks.available).toHaveBeenCalledTimes(2);
    expect(mocks.register).toHaveBeenCalledTimes(1);
  });

  it("ignores an availability response for an older username", async () => {
    let rejectFirst: (reason: Error) => void = () => {};
    mocks.available.mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        rejectFirst = reject;
      })
    );
    renderSignup();

    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));
    fireEvent.change(screen.getByLabelText(en.username), { target: { value: "first-user" } });
    fireEvent.blur(screen.getByLabelText(en.username));
    fireEvent.change(screen.getByLabelText(en.username), { target: { value: "second-user" } });
    fireEvent.blur(screen.getByLabelText(en.username));
    await waitFor(() => expect(screen.queryByText(en.checkingUsername)).not.toBeInTheDocument());

    expect(mocks.available).toHaveBeenCalledTimes(2);
    await act(async () => rejectFirst(new Error("Stale request failed")));

    expect(screen.queryByText(en.usernameCheckFailed)).not.toBeInTheDocument();
    expect(screen.getByLabelText(en.username)).not.toHaveAttribute("aria-invalid", "true");
  });

  it("focuses an unavailable username after submit and does not register", async () => {
    mocks.available.mockResolvedValue({ available: false });
    renderSignup();
    fillSignup();

    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));

    expect(await screen.findByText(en.usernameTaken)).toBeVisible();
    expect(screen.getByLabelText(en.username)).toHaveFocus();
    expect(mocks.register).not.toHaveBeenCalled();
  });

  it("keeps signup pending through navigation", async () => {
    let finish: (result: { slug: string; status: "signed-in" }) => void = () => {};
    mocks.register.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    renderSignup();
    fillSignup();
    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));
    await waitFor(() => expect(mocks.register).toHaveBeenCalledTimes(1));

    const submitButton = screen.getByRole("button", { name: en.createAccount });
    expect(submitButton).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByRole("button", { name: en.exploreDemo })).not.toBeInTheDocument();

    finish({ slug: "profile", status: "signed-in" });
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/u/profile"));
  });

  it("allows retry after signup fails", async () => {
    mocks.register.mockRejectedValueOnce(new Error("Authentication failed"));
    renderSignup();
    fillSignup();
    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));
    expect(await screen.findByRole("alert")).toHaveTextContent(en.signupError);
    expect(screen.getByRole("button", { name: en.createAccount })).toBeEnabled();
  });
});
