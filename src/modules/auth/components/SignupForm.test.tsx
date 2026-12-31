import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { mockTRPC } from "@tests/utils/trpc";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/i18n/locales/en.json";
import { SignupForm } from "./SignupForm";

const mocks = vi.hoisted(() => ({
  register: vi.fn(),
  available: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));
vi.mock("@/modules/shell/components/LanguageSelect", () => ({ LanguageSelect: () => null }));
vi.mock("@/features/auth/services/registerWithPassword", () => ({ registerWithPassword: mocks.register }));

function renderSignup(isOfficialInstance = true) {
  return render(<SignupForm nextPath={null} isOfficialInstance={isOfficialInstance} />);
}

function fillSignup() {
  if (!screen.queryByLabelText(en.username)) {
    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));
  }
  fireEvent.change(screen.getByLabelText(en.username), { target: { value: "new-user" } });
  fireEvent.change(screen.getByLabelText(en.email), { target: { value: "test@example.com" } });
  fireEvent.change(screen.getByPlaceholderText(en.createPasswordPlaceholder), {
    target: { value: "safe-password" },
  });
}

beforeEach(() => {
  mockTRPC({ "public.profile.availability": mocks.available });
  vi.resetAllMocks();
  mocks.available.mockResolvedValue({ available: true });
  mocks.register.mockResolvedValue("signed-in");
});

describe("SignupForm", () => {
  it("shows confirmation and preserves the terms links after registration", async () => {
    mocks.register.mockResolvedValue("needs-confirmation");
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
    expect(screen.getByRole("link", { name: en.exploreDemo })).toBeVisible();
  });

  it("opens the form for a person invited to a trip, without offering the demo", () => {
    render(<SignupForm nextPath="/invite/token-1" isOfficialInstance inviteTitle="Rome" />);
    expect(screen.getByRole("heading", { name: "Create your account to join Rome" })).toBeVisible();
    expect(screen.getByLabelText(en.username)).toBeVisible();
    expect(screen.queryByRole("link", { name: en.exploreDemo })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: en.back })).not.toBeInTheDocument();
  });

  it("offers only registration on a self-hosted instance", () => {
    renderSignup(false);
    expect(screen.getByLabelText(en.username)).toBeVisible();
    expect(screen.queryByRole("button", { name: en.back })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: en.createAccount })).toBeVisible();
    const targets = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(targets).toEqual(["/", "/login"]);
  });

  it("lets users correct a taken username before submitting", async () => {
    mocks.available.mockResolvedValueOnce({ available: false });
    mocks.register.mockResolvedValue("needs-confirmation");
    renderSignup();
    fillSignup();

    fireEvent.blur(screen.getByLabelText(en.username));
    expect(await screen.findByText(en.usernameTaken)).toBeVisible();

    fireEvent.change(screen.getByLabelText(en.username), { target: { value: "other-user" } });
    expect(screen.queryByText(en.usernameTaken)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));

    expect(await screen.findByText(en.signupConfirmation)).toBeVisible();
    expect(mocks.register).toHaveBeenCalledWith(expect.objectContaining({ username: "other-user" }));
    expect(screen.queryByRole("link", { name: en.exploreDemo })).not.toBeInTheDocument();
  });

  it("retries a failed username check without losing valid input", async () => {
    mocks.available.mockRejectedValueOnce(new Error("Availability request failed"));
    mocks.register.mockResolvedValue("needs-confirmation");
    renderSignup();
    fillSignup();

    fireEvent.blur(screen.getByLabelText(en.username));
    expect(await screen.findByText(en.usernameCheckFailed)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));

    expect(await screen.findByText(en.signupConfirmation)).toBeVisible();
    expect(mocks.available).toHaveBeenCalledTimes(2);
    expect(mocks.register).toHaveBeenCalledTimes(1);
  });

  it("clears a failed username check when the next one succeeds", async () => {
    mocks.available.mockRejectedValueOnce(new Error("Availability request failed"));
    renderSignup();
    fillSignup();
    const username = screen.getByLabelText(en.username);
    fireEvent.blur(username);
    expect(await screen.findByText(en.usernameCheckFailed)).toBeVisible();

    fireEvent.blur(username);
    await waitFor(() => expect(mocks.available).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText(en.checkingUsername)).not.toBeInTheDocument());
    expect(username).not.toHaveAttribute("aria-invalid", "true");
  });

  it("names what is missing or malformed, and registers nothing", async () => {
    renderSignup();
    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));
    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));
    for (const message of [en.usernameRequired, en.emailRequired, en.passwordMinLength])
      expect(await screen.findByText(message)).toBeVisible();

    fireEvent.change(screen.getByLabelText(en.username), { target: { value: "two words" } });
    fireEvent.change(screen.getByLabelText(en.email), { target: { value: "user@domain" } });
    expect(await screen.findByText(en.usernameInvalid)).toBeVisible();
    expect(await screen.findByText(en.emailInvalid)).toBeVisible();
    expect(mocks.register).not.toHaveBeenCalled();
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
    let finish: (result: "signed-in") => void = () => {};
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
    expect(screen.queryByRole("link", { name: en.exploreDemo })).not.toBeInTheDocument();

    finish("signed-in");
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/u"));
    expect(submitButton).toHaveAttribute("aria-busy", "true");
  });

  it("allows retry after signup fails", async () => {
    mocks.register
      .mockRejectedValueOnce(new Error("Authentication failed"))
      .mockResolvedValueOnce("signed-in");
    renderSignup();
    fillSignup();
    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));
    expect(await screen.findByRole("alert")).toHaveTextContent(en.signupError);
    fireEvent.click(screen.getByRole("button", { name: en.createAccount }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/u"));
  });
});
