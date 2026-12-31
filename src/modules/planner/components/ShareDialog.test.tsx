import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { chooseSelectOption } from "@tests/utils/select";
import { createTRPCWrapper, mockTRPC } from "@tests/utils/trpc";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShareMembersData, ShareTier } from "@/features/members/types";
import { toast } from "@/ui/components/overlays";

import { ShareDialog } from "./ShareDialog";

type AddInput = { planId: string; email: string; tier: ShareTier };
type UpdateInput = { planId: string; userId: string; tier: ShareTier };
type RemoveInput = { planId: string; userId: string };

const shared = vi.hoisted(() => ({
  data: { ownerId: "owner", members: [], inviteToken: null } as ShareMembersData,
  add: vi.fn<(input: AddInput) => Promise<void>>(),
  update: vi.fn<(input: UpdateInput) => Promise<void>>(),
  remove: vi.fn<(input: RemoveInput) => Promise<void>>(),
  leave: vi.fn<(input: { planId: string }) => Promise<void>>(),
  createLink: vi.fn<() => Promise<{ inviteToken: string }>>(),
  deleteLink: vi.fn<() => Promise<void>>(),
  membersError: false,
  membersFetches: 0,
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: shared.push, refresh: shared.refresh }),
  usePathname: () => "/p/plan-1",
  useSearchParams: () => new URLSearchParams(),
}));

function renderSharing({
  canManageMembers = true,
  viewerUserId = "owner",
  isDemo = false,
}: {
  canManageMembers?: boolean;
  viewerUserId?: string;
  isDemo?: boolean;
} = {}) {
  const onClose = vi.fn();
  const { wrapper, queryClient, trpc } = createTRPCWrapper();
  const membersKey = trpc.viewer.members.get.queryKey({ planId: "plan-1" });
  queryClient.setQueryData(membersKey, shared.data, { updatedAt: 0 });
  render(
    <ShareDialog trip={{ planId: "plan-1", canManageMembers, viewerUserId, isDemo }} onClose={onClose} />,
    { wrapper }
  );
  return { onClose };
}

function expectNoInvites() {
  expect(screen.queryByRole("button", { name: "Copy invite link" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Invite by email" })).not.toBeInTheDocument();
}

function openEmailInvite() {
  fireEvent.click(screen.getByRole("button", { name: "Invite by email" }));
}

beforeEach(() => {
  shared.data = {
    ownerId: "owner",
    members: [
      { userId: "owner", tier: "admin", displayName: "Owner", photoUrl: null },
      { userId: "member", tier: "member", displayName: "Member", photoUrl: null },
    ],
    inviteToken: null,
  };
  shared.add.mockReset().mockResolvedValue(undefined);
  shared.update.mockReset().mockResolvedValue(undefined);
  shared.remove.mockReset().mockResolvedValue(undefined);
  shared.leave.mockReset().mockResolvedValue(undefined);
  shared.createLink.mockReset().mockResolvedValue({ inviteToken: "token-1" });
  shared.deleteLink.mockReset().mockResolvedValue(undefined);
  shared.membersError = false;
  shared.membersFetches = 0;
  mockTRPC({
    "viewer.members.get": async () => {
      shared.membersFetches += 1;
      if (shared.membersError) throw new Error("offline");
      return shared.data;
    },
    "viewer.members.add": async (input: AddInput) => {
      await shared.add(input);
      const added = { userId: "new-member", tier: input.tier, displayName: null, photoUrl: null };
      shared.data = { ...shared.data, members: [...shared.data.members, added] };
    },
    "viewer.members.update": shared.update,
    "viewer.members.remove": shared.remove,
    "viewer.members.leave": shared.leave,
    "viewer.members.createInviteLink": shared.createLink,
    "viewer.members.deleteInviteLink": shared.deleteLink,
  });
  shared.push.mockClear();
  shared.refresh.mockClear();
});

describe("ShareDialog", () => {
  it("retries loading members after a failure", async () => {
    shared.membersError = true;
    renderSharing();

    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load members.");
    const fetches = shared.membersFetches;
    shared.membersError = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => expect(shared.membersFetches).toBeGreaterThan(fetches));
    expect(await screen.findByRole("combobox", { name: "Role for Member" })).toBeInTheDocument();
  });

  it("shows who is in the demo trip, and lets nobody change it", async () => {
    renderSharing({ isDemo: true, canManageMembers: false });
    expect(await screen.findByText("Member", { selector: "p" })).toBeInTheDocument();
    expectNoInvites();
    expect(screen.getByText("Create a free account to invite your friends to a trip.")).toBeInTheDocument();
    for (const role of screen.getAllByRole("combobox")) expect(role).toBeDisabled();
  });

  it("warns before closing with an email that was not invited", async () => {
    const { onClose } = renderSharing();
    openEmailInvite();
    fireEvent.change(screen.getByRole("textbox", { name: "Email address…" }), {
      target: { value: "new@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).not.toHaveBeenCalled();
    const discard = within(await screen.findByRole("alertdialog", { name: "Discard changes?" }));
    fireEvent.click(discard.getByRole("button", { name: "Discard" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("adds a member through the shared mutation", async () => {
    renderSharing();
    openEmailInvite();
    fireEvent.change(screen.getByPlaceholderText("Email address…"), {
      target: { value: "new@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Share" }));

    await waitFor(() =>
      expect(shared.add).toHaveBeenCalledWith({
        planId: "plan-1",
        email: "new@example.com",
        tier: "member",
      })
    );
    expect(await screen.findByText("Member added.")).toBeInTheDocument();
    expect(await screen.findAllByRole("combobox", { name: /^Role for/ })).toHaveLength(3);
  });

  it("validates the invite email before calling the mutation", async () => {
    renderSharing();
    openEmailInvite();
    const email = screen.getByRole("textbox", { name: "Email address…" });
    fireEvent.change(email, { target: { value: "not-an-email" } });
    fireEvent.click(screen.getByRole("button", { name: "Share" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a valid email.");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(shared.add).not.toHaveBeenCalled();
  });

  it("hides invitations and keeps owner role changes unavailable to ordinary members", () => {
    renderSharing({ canManageMembers: false, viewerUserId: "member" });
    expectNoInvites();
    expect(screen.getByRole("combobox", { name: "Role for Owner" })).toBeDisabled();
    const memberRole = screen.getByRole("combobox", { name: "Role for Member" });
    fireEvent.click(memberRole);
    expect(screen.queryByRole("option", { name: "Admin" })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Leave planner" })).toBeInTheDocument();
  });

  it("rolls back a failed optimistic role change", async () => {
    const toastError = vi.spyOn(toast, "error");
    let fail!: (reason: Error) => void;
    shared.update.mockImplementationOnce(
      () =>
        new Promise<void>((_, reject) => {
          fail = reject;
        })
    );
    renderSharing();
    const role = screen.getByRole("combobox", { name: "Role for Member" });
    await chooseSelectOption(role, "Admin");
    await waitFor(() => expect(role).toHaveTextContent("Admin"));
    await act(async () => fail(new Error("offline")));
    await waitFor(() => expect(role).toHaveTextContent("Member"));
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining("Unable to update members"));
  });

  it("returns to the dashboard after leaving", async () => {
    renderSharing({ canManageMembers: false, viewerUserId: "member" });
    await chooseSelectOption(screen.getByRole("combobox", { name: "Role for Member" }), "Leave planner");
    expect(shared.leave).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Leave planner" }));
    await waitFor(() => expect(shared.leave).toHaveBeenCalledWith({ planId: "plan-1" }));
    await waitFor(() => expect(shared.push).toHaveBeenCalledWith("/u"));
    expect(shared.refresh).toHaveBeenCalledOnce();
  });

  it("locks the invitation while pending and submits only once", async () => {
    let resolve!: () => void;
    shared.add.mockImplementationOnce(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        })
    );
    renderSharing();
    openEmailInvite();
    const email = screen.getByRole("textbox", { name: "Email address…" });
    fireEvent.change(email, { target: { value: "new@example.com" } });
    const submit = screen.getByRole("button", { name: "Share" });
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() => expect(shared.add).toHaveBeenCalledOnce());
    expect(email).toBeDisabled();
    expect(screen.getByRole("radio", { name: /^Admin/ })).toBeDisabled();
    expect(submit).toHaveAttribute("aria-busy", "true");
    await act(async () => resolve());
    expect(await screen.findByText("Member added.")).toBeInTheDocument();
    expect(email).toHaveValue("");
  });

  it.each([
    [
      { data: { code: "PRECONDITION_FAILED" } },
      "This email has no account yet. Ask them to sign up first, then invite again.",
    ],
    [new Error("offline"), "We could not add this member. Please try again."],
  ] as const)(
    "keeps a failed invite editable and preserves its tier on retry: %s",
    async (error, message) => {
      const toastError = vi.spyOn(toast, "error").mockClear();
      shared.add.mockRejectedValueOnce(error);
      renderSharing();
      openEmailInvite();
      const email = screen.getByRole("textbox", { name: "Email address…" });
      const role = screen.getByRole("radio", { name: /^Admin/ });
      const submit = screen.getByRole("button", { name: "Share" });
      fireEvent.click(role);
      fireEvent.change(email, { target: { value: "first@example.com" } });
      fireEvent.click(submit);
      if (error instanceof Error) await waitFor(() => expect(toastError).toHaveBeenCalledWith(message));
      else {
        expect(await screen.findByRole("alert")).toHaveTextContent(message);
        expect(toastError).not.toHaveBeenCalled();
      }
      expect(email).toHaveValue("first@example.com");
      fireEvent.change(email, { target: { value: "next@example.com" } });
      await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
      fireEvent.click(submit);
      expect(await screen.findByText("Member added.")).toBeInTheDocument();
      expect(shared.add).toHaveBeenLastCalledWith({
        planId: "plan-1",
        email: "next@example.com",
        tier: "admin",
      });
      expect(email).toHaveValue("");
      expect(screen.getByRole("radio", { name: /^Member/ })).toBeChecked();
      expect(screen.getByText("next@example.com · Admin")).toBeVisible();
      fireEvent.change(email, { target: { value: "another@example.com" } });
      await waitFor(() => expect(screen.queryByText("Member added.")).not.toBeInTheDocument());
      fireEvent.click(submit);
      await waitFor(() =>
        expect(shared.add).toHaveBeenLastCalledWith({
          planId: "plan-1",
          email: "another@example.com",
          tier: "member",
        })
      );
    }
  );

  it("keeps member removal reversible until confirmed and preserves the member after failure", async () => {
    shared.remove.mockRejectedValueOnce(new Error("offline"));
    renderSharing();
    const role = screen.getByRole("combobox", { name: "Role for Member" });
    await chooseSelectOption(role, "Remove member");
    expect(shared.remove).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(shared.remove).not.toHaveBeenCalled();
    await chooseSelectOption(role, "Remove member");
    fireEvent.click(await screen.findByRole("button", { name: "Remove member" }));
    await waitFor(() => expect(shared.remove).toHaveBeenCalledOnce());
    expect(await screen.findByRole("alertdialog", { name: "Remove member" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Role for Member", hidden: true })).toBeInTheDocument();
  });

  describe("invite link", () => {
    const write = vi.fn<(items: { text: Promise<Blob> }[]) => Promise<void>>();

    beforeEach(() => {
      write.mockReset().mockImplementation(async ([item]) => void (await item.text));
      vi.stubGlobal("navigator", { ...window.navigator, clipboard: { write } });
      vi.stubGlobal(
        "ClipboardItem",
        class {
          text: Promise<Blob>;
          constructor(items: { "text/plain": Promise<Blob> }) {
            this.text = items["text/plain"];
          }
        }
      );
    });
    afterEach(() => vi.unstubAllGlobals());

    const copyButton = () => screen.getByRole("button", { name: "Copy invite link" });

    it("copies the current link each time, even when another admin replaced it", async () => {
      renderSharing();
      expect(screen.queryByRole("button", { name: "Turn off link" })).not.toBeInTheDocument();

      fireEvent.click(copyButton());
      expect(await screen.findByText(/^Link copied/)).toBeInTheDocument();
      expect(await (await write.mock.calls[0][0][0].text).text()).toBe(
        `${window.location.origin}/invite/token-1`
      );

      shared.createLink.mockResolvedValue({ inviteToken: "token-2" });
      fireEvent.click(copyButton());
      await waitFor(() => expect(write).toHaveBeenCalledTimes(2));
      expect(await (await write.mock.calls[1][0][0].text).text()).toBe(
        `${window.location.origin}/invite/token-2`
      );
    });

    it("shows the link when the browser does not let the page copy it", async () => {
      write.mockRejectedValue(new Error("NotAllowedError"));
      renderSharing();
      fireEvent.click(copyButton());

      expect(await screen.findByRole("textbox", { name: /^Copy this link/ })).toHaveValue(
        `${window.location.origin}/invite/token-1`
      );
      expect(screen.queryByText(/^Link copied/)).not.toBeInTheDocument();
    });

    it("forgets the copy when removing a member turns the link off", async () => {
      renderSharing();
      fireEvent.click(copyButton());
      expect(await screen.findByText(/^Link copied/)).toBeInTheDocument();

      await chooseSelectOption(screen.getByRole("combobox", { name: "Role for Member" }), "Remove member");
      const confirm = within(await screen.findByRole("alertdialog", { name: "Remove member" }));
      expect(confirm.getByText(/the current invite link will stop working/)).toBeInTheDocument();
      fireEvent.click(confirm.getByRole("button", { name: "Remove member" }));
      await waitFor(() => expect(screen.queryByText(/^Link copied/)).not.toBeInTheDocument());
    });

    it("says that the link was not created", async () => {
      const toastError = vi.spyOn(toast, "error").mockClear();
      shared.createLink.mockRejectedValue(new Error("offline"));
      renderSharing();
      fireEvent.click(copyButton());

      await waitFor(() =>
        expect(toastError).toHaveBeenCalledWith("We could not create the link. Please try again.")
      );
      expect(screen.queryByText(/^Link copied/)).not.toBeInTheDocument();
    });

    it("turns the link off only after a confirmation", async () => {
      shared.data = { ...shared.data, inviteToken: "token-1" };
      renderSharing();
      fireEvent.click(screen.getByRole("button", { name: "Turn off link" }));
      expect(shared.deleteLink).not.toHaveBeenCalled();

      const confirm = within(await screen.findByRole("alertdialog", { name: "Turn off link" }));
      fireEvent.click(confirm.getByRole("button", { name: "Turn off link" }));
      await waitFor(() =>
        expect(screen.queryByRole("button", { name: "Turn off link", hidden: true })).not.toBeInTheDocument()
      );
    });
  });
});
