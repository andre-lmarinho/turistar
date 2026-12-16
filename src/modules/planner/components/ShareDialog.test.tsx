import type { QueryClient, UseMutationOptions } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { TRPCClientError } from "@trpc/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AddMemberResult, ShareMembersData, ShareTier } from "@/features/members/types";

import { ShareDialog } from "./ShareDialog";

// The same shape that the browser receives from /api/trpc.
const userNotRegistered = TRPCClientError.from({
  error: {
    message: "Request failed.",
    code: -32004,
    data: {
      code: "NOT_FOUND",
      httpStatus: 404,
      path: "viewer.members.add",
      reason: "USER_NOT_REGISTERED",
    },
  },
});

type AddInput = { planId: string; email: string; tier: ShareTier };
type UpdateInput = { planId: string; userId: string; tier: ShareTier };
type RemoveInput = { planId: string; userId: string };
type Snapshot = { previous?: ShareMembersData };

const shared = vi.hoisted(() => ({
  client: null as QueryClient | null,
  data: { ownerId: "owner", members: [] } as ShareMembersData,
  add: vi.fn<(input: AddInput) => Promise<AddMemberResult>>(),
  update: vi.fn<(input: UpdateInput) => Promise<void>>(),
  remove: vi.fn<(input: RemoveInput) => Promise<void>>(),
  leave: vi.fn<(input: { planId: string }) => Promise<string>>(),
  queryEnabled: false,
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

vi.mock("@/trpc/react", async () => {
  const { useQuery, useMutation, useQueryClient } = await import("@tanstack/react-query");
  const key = ["members"];
  return {
    trpc: {
      useUtils: () => {
        const client = useQueryClient();
        shared.client = client;
        return {
          viewer: {
            members: {
              get: {
                cancel: () => client.cancelQueries({ queryKey: key }),
                getData: () => client.getQueryData<ShareMembersData>(key),
                setData: (
                  _input: unknown,
                  data:
                    | ShareMembersData
                    | ((current: ShareMembersData | undefined) => ShareMembersData | undefined)
                ) => client.setQueryData<ShareMembersData>(key, data),
                invalidate: vi.fn(),
                reset: vi.fn(),
              },
            },
          },
        };
      },
      viewer: {
        members: {
          get: {
            useQuery: (_input: unknown, options: { enabled: boolean }) => {
              shared.queryEnabled = options.enabled;
              return useQuery({
                queryKey: key,
                queryFn: async () => {
                  shared.membersFetches += 1;
                  if (shared.membersError) throw new Error("offline");
                  return shared.data;
                },
                initialData: shared.data,
                enabled: options.enabled,
                retry: false,
              });
            },
          },
          add: {
            useMutation: (options: UseMutationOptions<AddMemberResult, Error, AddInput>) =>
              useMutation({ ...options, mutationFn: (input) => shared.add(input), retry: false }),
          },
          update: {
            useMutation: (options: UseMutationOptions<void, Error, UpdateInput, Snapshot>) =>
              useMutation({ ...options, mutationFn: (input) => shared.update(input), retry: false }),
          },
          remove: {
            useMutation: (options: UseMutationOptions<void, Error, RemoveInput, Snapshot>) =>
              useMutation({ ...options, mutationFn: (input) => shared.remove(input), retry: false }),
          },
          leave: {
            useMutation: (options: UseMutationOptions<string, Error, { planId: string }>) =>
              useMutation({ ...options, mutationFn: (input) => shared.leave(input), retry: false }),
          },
        },
      },
    },
  };
});

function renderSharing({
  canManageMembers = true,
  viewerUserId = "owner",
  isDemo = false,
}: {
  canManageMembers?: boolean;
  viewerUserId?: string | null;
  isDemo?: boolean;
} = {}) {
  const onClose = vi.fn();
  render(
    <ShareDialog trip={{ planId: "plan-1", canManageMembers, viewerUserId, isDemo }} onClose={onClose} />
  );
  return { onClose };
}

async function chooseSelectOption(trigger: HTMLElement, label: string) {
  fireEvent.click(trigger);
  fireEvent.keyDown(await screen.findByRole("option", { name: label }), { key: "Enter" });
}

beforeEach(() => {
  shared.data = {
    ownerId: "owner",
    members: [
      { userId: "owner", tier: "admin", slug: "owner", displayName: "Owner", avatarUrl: null },
      { userId: "member", tier: "member", slug: "member", displayName: "Member", avatarUrl: null },
    ],
  };
  shared.add.mockReset().mockResolvedValue({ userId: "new-member", tier: "member" });
  shared.update.mockReset().mockResolvedValue(undefined);
  shared.remove.mockReset().mockResolvedValue(undefined);
  shared.leave.mockReset().mockResolvedValue("/");
  shared.queryEnabled = false;
  shared.membersError = false;
  shared.membersFetches = 0;
  shared.push.mockClear();
  shared.refresh.mockClear();
});

describe("ShareDialog", () => {
  it("shares one query observer across invite and list", () => {
    renderSharing();
    expect(
      shared.client
        ?.getQueryCache()
        .find({ queryKey: ["members"] })
        ?.getObserversCount()
    ).toBe(1);
  });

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

  it("hides member management and does not load members in the demo", () => {
    renderSharing({ isDemo: true });
    expect(screen.queryByLabelText("Email address…")).not.toBeInTheDocument();
    expect(screen.getByText("Unavailable in demo mode")).toBeInTheDocument();
    expect(shared.queryEnabled).toBe(false);
    expect(screen.queryByRole("combobox", { name: "Role for Owner" })).not.toBeInTheDocument();
  });

  it("warns before closing with an email that was not invited", async () => {
    const { onClose } = renderSharing();
    fireEvent.change(screen.getByRole("textbox", { name: "Email address…" }), {
      target: { value: "new@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).not.toHaveBeenCalled();
    const discard = within(await screen.findByRole("alertdialog", { name: "Discard changes?" }));
    fireEvent.click(discard.getByRole("button", { name: "Discard" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("shows translated role labels in the invitation selector", () => {
    renderSharing();

    const role = screen.getByRole("combobox", { name: "Select member role" });
    expect(role).toHaveTextContent("Member");
    fireEvent.click(role);
    expect(screen.getByRole("option", { name: "Admin" })).toBeInTheDocument();
  });

  it("adds a member through the shared mutation", async () => {
    renderSharing();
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
    expect(shared.client?.getQueryData<ShareMembersData>(["members"])?.members).toHaveLength(3);
  });

  it("validates the invite email before calling the mutation", async () => {
    renderSharing();
    const email = screen.getByRole("textbox", { name: "Email address…" });
    fireEvent.change(email, { target: { value: "not-an-email" } });
    fireEvent.click(screen.getByRole("button", { name: "Share" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a valid email.");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(shared.add).not.toHaveBeenCalled();
  });

  it("hides invitations and keeps owner role changes unavailable to ordinary members", () => {
    renderSharing({ canManageMembers: false, viewerUserId: "member" });
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Role for Owner" })).toBeDisabled();
    const memberRole = screen.getByRole("combobox", { name: "Role for Member" });
    fireEvent.click(memberRole);
    expect(screen.queryByRole("option", { name: "Admin" })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Leave planner" })).toBeInTheDocument();
  });

  it("rolls back a failed optimistic role change", async () => {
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
    const memberRow = role.closest(".rounded-md.py-2");
    expect(memberRow).toContainElement(screen.getByRole("alert"));
    expect(memberRow).toHaveTextContent("Unable to update members");
  });

  it("navigates to the server-provided destination after leaving", async () => {
    renderSharing({ canManageMembers: false, viewerUserId: "member" });
    await chooseSelectOption(screen.getByRole("combobox", { name: "Role for Member" }), "Leave planner");
    expect(shared.leave).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Leave planner" }));
    await waitFor(() => expect(shared.leave).toHaveBeenCalledWith({ planId: "plan-1" }));
    await waitFor(() => expect(shared.push).toHaveBeenCalledWith("/"));
    expect(shared.refresh).toHaveBeenCalledOnce();
  });

  it("locks the invitation while pending and submits only once", async () => {
    let resolve!: (result: AddMemberResult) => void;
    shared.add.mockImplementationOnce(
      () =>
        new Promise<AddMemberResult>((done) => {
          resolve = done;
        })
    );
    renderSharing();
    const email = screen.getByRole("textbox", { name: "Email address…" });
    fireEvent.change(email, { target: { value: "new@example.com" } });
    const submit = screen.getByRole("button", { name: "Share" });
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() => expect(shared.add).toHaveBeenCalledOnce());
    expect(email).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Select member role" })).toBeDisabled();
    expect(submit).toHaveAttribute("aria-busy", "true");
    await act(async () => resolve({ userId: "new-member", tier: "member" }));
    expect(await screen.findByText("Member added.")).toBeInTheDocument();
    expect(email).toHaveValue("");
  });

  it.each([
    [userNotRegistered, "This email has no account yet. Ask them to sign up first, then invite again."],
    [new Error("offline"), "We could not add this member. Please try again."],
  ] as const)(
    "keeps a failed invite editable and preserves its tier on retry: %s",
    async (error, message) => {
      shared.add.mockRejectedValueOnce(error);
      renderSharing();
      const email = screen.getByRole("textbox", { name: "Email address…" });
      const role = screen.getByRole("combobox", { name: "Select member role" });
      const submit = screen.getByRole("button", { name: "Share" });
      await chooseSelectOption(role, "Admin");
      fireEvent.change(email, { target: { value: "first@example.com" } });
      fireEvent.click(submit);
      expect(await screen.findByRole("alert")).toHaveTextContent(message);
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
      expect(role).toHaveTextContent("Admin");
      fireEvent.change(email, { target: { value: "another@example.com" } });
      await waitFor(() => expect(screen.queryByText("Member added.")).not.toBeInTheDocument());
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
    expect(shared.client?.getQueryData<ShareMembersData>(["members"])?.members).toHaveLength(2);
  });
});
