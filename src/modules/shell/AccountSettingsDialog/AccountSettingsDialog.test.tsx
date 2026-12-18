import { useMutation } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "next-themes";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEMO_EMAIL } from "@/features/demo/lib/demo";
import { toast } from "@/ui/components/overlays";

import { AccountSettingsDialog } from "./AccountSettingsDialog";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  pathname: "/u/traveler",
  changePassword: vi.fn(),
  sendResetPasswordEmail: vi.fn(),
  setLocale: vi.fn(),
}));

vi.mock("@/trpc/client", () => ({
  trpc: {
    viewer: {
      profile: {
        update: {
          useMutation: () => useMutation({ mutationFn: (profile) => mocks.mutateAsync(profile) }),
        },
      },
    },
  },
}));
vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}));
vi.mock("@/features/auth/handlers/changePassword", () => ({ changePassword: mocks.changePassword }));
vi.mock("@/features/auth/handlers/sendResetPasswordEmail", () => ({
  sendResetPasswordEmail: mocks.sendResetPasswordEmail,
}));
vi.mock("@/i18n/actions", () => ({ setLocale: mocks.setLocale }));

function dialog(onOpenChange = vi.fn(), email = "traveler@example.test") {
  return (
    <AccountSettingsDialog
      open
      onOpenChange={onOpenChange}
      displayName="Traveler"
      slug="traveler"
      email={email}
    />
  );
}

function editProfile() {
  fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pathname = "/u/traveler";
  mocks.mutateAsync.mockResolvedValue({});
});

describe("AccountSettingsDialog", () => {
  it("offers to save only after the profile changes", () => {
    render(dialog());
    editProfile();
    const save = screen.getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Updated" } });
    expect(save).toBeEnabled();
  });

  it("asks before discarding a draft and reopens with the saved profile", async () => {
    const onOpenChange = vi.fn();
    const view = render(dialog(onOpenChange));
    editProfile();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Unsaved" } });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Discard" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    view.rerender(
      <AccountSettingsDialog
        open={false}
        onOpenChange={onOpenChange}
        displayName="Traveler"
        slug="traveler"
        email="traveler@example.test"
      />
    );
    await waitFor(() => expect(screen.queryByLabelText("Name")).not.toBeInTheDocument());
    view.rerender(dialog());
    editProfile();
    expect(screen.getByLabelText("Name")).toHaveValue("Traveler");
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it("stays on the trip after saving the profile from its page", async () => {
    mocks.pathname = "/p/lisbon";
    render(dialog());
    editProfile();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Updated" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("starts with the system theme and saves an explicit choice without submitting the profile", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addListener: vi.fn(), removeListener: vi.fn() }));
    const view = render(<ThemeProvider attribute="class">{dialog()}</ThemeProvider>);
    try {
      const system = screen.getByRole("radio", { name: "System" });
      expect(system).toBeChecked();
      fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
      await waitFor(() => expect(document.documentElement).toHaveClass("dark"));
      expect(localStorage.getItem("theme")).toBe("dark");
      fireEvent.click(system);
      await waitFor(() => expect(document.documentElement).toHaveClass("light"));
      expect(localStorage.getItem("theme")).toBe("system");
      expect(mocks.mutateAsync).not.toHaveBeenCalled();
    } finally {
      view.unmount();
      localStorage.removeItem("theme");
      document.documentElement.classList.remove("light", "dark");
      document.documentElement.style.removeProperty("color-scheme");
      vi.unstubAllGlobals();
    }
  });

  it("focuses and describes the invalid field without sending a mutation", async () => {
    render(dialog());
    editProfile();
    const name = screen.getByLabelText("Name");
    fireEvent.change(name, { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(name).toHaveFocus());
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription("Enter your name.");
    expect(mocks.mutateAsync).not.toHaveBeenCalled();

    fireEvent.change(name, { target: { value: "Updated" } });
    const username = screen.getByLabelText("Username");
    fireEvent.change(username, { target: { value: "invalid_username" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(username).toHaveFocus());
    expect(username).toHaveAttribute("aria-invalid", "true");
  });

  it("keeps entered values on failure and identifies an occupied username", async () => {
    mocks.mutateAsync.mockRejectedValue({ data: { code: "CONFLICT" }, message: "Database details" });
    render(dialog());
    editProfile();
    const username = screen.getByLabelText("Username");
    fireEvent.change(username, { target: { value: "occupied" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Username already taken.");
    expect(username).toHaveValue("occupied");
    expect(username).toHaveAttribute("aria-invalid", "true");
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("announces an occupied username without moving focus after saving", async () => {
    let reject: (cause: unknown) => void = () => {};
    mocks.mutateAsync.mockReturnValue(
      new Promise((_, rejectPromise) => {
        reject = rejectPromise;
      })
    );
    render(dialog());
    await waitFor(() => expect(screen.getByRole("button", { name: "Close" })).toHaveFocus());
    editProfile();
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveFocus());
    const username = screen.getByLabelText("Username");
    const submit = screen.getByRole("button", { name: "Save changes" });
    fireEvent.change(username, { target: { value: "occupied" } });
    submit.focus();
    fireEvent.click(submit);
    await waitFor(() => expect(username).toHaveAttribute("readonly"));
    await act(async () => reject({ data: { code: "CONFLICT" } }));
    await waitFor(() => expect(username).not.toHaveAttribute("readonly"));
    expect(submit).toHaveFocus();
    expect(username).toHaveAccessibleDescription(expect.stringContaining("Username already taken."));
  });

  it("prevents repeated submissions and dismissal while saving, preserving the action label", async () => {
    const toastError = vi.spyOn(toast, "error");
    let reject: (cause: unknown) => void = () => {};
    mocks.mutateAsync.mockReturnValue(
      new Promise((_, rejectPromise) => {
        reject = rejectPromise;
      })
    );
    const onOpenChange = vi.fn();
    render(dialog(onOpenChange));
    editProfile();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Updated" } });
    const form = screen.getByRole("button", { name: "Save changes" }).closest("form");
    expect(form).not.toBeNull();
    fireEvent.submit(form as HTMLFormElement);
    fireEvent.submit(form as HTMLFormElement);
    await waitFor(() => expect(mocks.mutateAsync).toHaveBeenCalledTimes(1));

    expect(screen.getByRole("button", { name: "Save changes" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: "Save changes" })).toHaveAttribute("aria-busy", "true");
    expect(screen.getByLabelText("Username")).toHaveAttribute("readonly");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenChange).not.toHaveBeenCalled();

    await act(async () => reject(new Error("Internal details")));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Unable to save your settings."));
  });

  it("normalizes the submitted username and refreshes the updated profile without reloading the page", async () => {
    const onOpenChange = vi.fn();
    render(dialog(onOpenChange));
    editProfile();
    fireEvent.change(screen.getByLabelText("Username"), { target: { value: " Updated-Name " } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/u/updated-name"));
    expect(mocks.mutateAsync).toHaveBeenCalledWith({ displayName: "Traveler", slug: "updated-name" });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Profile saved.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Edit profile" })).toHaveFocus();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("cancels a profile draft and opens one form at a time", () => {
    render(dialog());
    editProfile();
    expect(screen.getByRole("button", { name: "Change password" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Unsaved" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByText("Traveler")).toBeVisible();
    expect(screen.queryByText("Profile saved.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change password" })).toBeEnabled();
  });

  it("shows every language and changes it at once", async () => {
    mocks.setLocale.mockRejectedValueOnce(new Error("Cookie failure"));
    render(dialog());
    expect(screen.getByRole("radio", { name: "English" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Português (Brasil)" }));

    expect(mocks.setLocale).toHaveBeenCalledWith("pt-BR");
    expect(await screen.findByRole("alert")).toBeVisible();
  });

  it("sends a reset link to a signed-in person who forgot the current password", async () => {
    mocks.sendResetPasswordEmail
      .mockRejectedValueOnce(new Error("Rate limit"))
      .mockResolvedValueOnce(undefined);
    render(dialog());
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    fireEvent.click(screen.getByRole("button", { name: "Forgot your password?" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to send a reset link. Try again.");
    fireEvent.click(screen.getByRole("button", { name: "Forgot your password?" }));

    expect(await screen.findByText("Check your email for a reset link.")).toBeVisible();
    expect(mocks.sendResetPasswordEmail).toHaveBeenLastCalledWith({
      email: "traveler@example.test",
      redirectTo: `${window.location.origin}/forgot-password/reset`,
    });
  });

  function fillPasswords(current: string, next: string) {
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: current } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: next } });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));
  }

  it("changes the password without saving the profile and confirms it", async () => {
    mocks.changePassword.mockResolvedValue("changed");
    render(dialog());
    // The dialog focuses its first control a frame after it opens. A person cannot act sooner.
    await waitFor(() => expect(screen.getByRole("button", { name: "Close" })).toHaveFocus());
    fillPasswords("old-secret", "new-secret");

    expect(await screen.findByText("Password changed.")).toBeVisible();
    expect(mocks.changePassword).toHaveBeenCalledWith({
      email: "traveler@example.test",
      currentPassword: "old-secret",
      newPassword: "new-secret",
    });
    expect(screen.getByRole("button", { name: "Change password" })).toHaveFocus();
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it("marks the current password when it is wrong", async () => {
    mocks.changePassword.mockResolvedValue("wrongPassword");
    render(dialog());
    fillPasswords("wrong", "new-secret");

    expect(await screen.findByRole("alert")).toHaveTextContent("The current password is incorrect.");
    expect(screen.getByLabelText("Current password")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("New password")).toHaveValue("new-secret");
  });

  it("rejects a short new password without sending it", async () => {
    render(dialog());
    fillPasswords("old-secret", "123");

    expect(await screen.findByRole("alert")).toHaveTextContent("Password must be at least 6 characters.");
    expect(mocks.changePassword).not.toHaveBeenCalled();
  });

  it("rejects a new password equal to the current one without sending it", async () => {
    render(dialog());
    fillPasswords("old-secret", "old-secret");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Choose a password different from the current one."
    );
    expect(mocks.changePassword).not.toHaveBeenCalled();
  });

  it("stays open while the password changes", async () => {
    let resolve: (result: string) => void = () => {};
    mocks.changePassword.mockReturnValue(
      new Promise((resolvePromise) => {
        resolve = resolvePromise;
      })
    );
    const onOpenChange = vi.fn();
    render(dialog(onOpenChange));
    fillPasswords("old-secret", "new-secret");
    await waitFor(() => expect(screen.getByRole("button", { name: "Close" })).toBeDisabled());
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(onOpenChange).not.toHaveBeenCalled();

    await act(async () => resolve("failed"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to change your password. Try again.");
  });

  it("does not offer a password change on the shared demo account", () => {
    render(dialog(vi.fn(), DEMO_EMAIL));
    expect(screen.queryByRole("button", { name: "Change password" })).not.toBeInTheDocument();
  });
});
