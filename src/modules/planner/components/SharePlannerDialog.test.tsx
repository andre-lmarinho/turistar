import type { QueryClient, UseMutationOptions } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AddMemberResult, ShareMembersData, ShareTier } from "@/features/members/types";
import { SharePlannerDialog } from "./SharePlannerDialog";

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
            useQuery: (_input: unknown, options: { enabled: boolean }) =>
              useQuery({
                queryKey: key,
                queryFn: async () => shared.data,
                initialData: shared.data,
                enabled: options.enabled,
              }),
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
  shared.push.mockClear();
  shared.refresh.mockClear();
});
function openDialog(canManageMembers = true, viewerUserId = "owner") {
  render(
    <SharePlannerDialog planId="plan-1" canManageMembers={canManageMembers} viewerUserId={viewerUserId} />
  );
  fireEvent.click(screen.getByRole("button", { name: "Share planner" }));
}
describe("SharePlannerDialog", () => {
  it("provides a description and shares one query observer across invite and list", () => {
    openDialog();
    expect(screen.getByRole("dialog", { name: "Share planner" })).toHaveAccessibleDescription(
      "Invite people and manage planner members."
    );
    expect(
      shared.client
        ?.getQueryCache()
        .find({ queryKey: ["members"] })
        ?.getObserversCount()
    ).toBe(1);
  });
  it("shows translated role labels in the invitation selector", async () => {
    openDialog();

    expect(screen.getByRole("combobox", { name: "Select member role" })).toHaveValue("member");
    expect(screen.getAllByRole("option", { name: "Admin" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("option", { name: "Member" }).length).toBeGreaterThan(0);
  });

  it("adds a member through the shared mutation", async () => {
    openDialog();
    fireEvent.change(screen.getByPlaceholderText("Email address…"), { target: { value: "new@example.com" } });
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
    openDialog();
    const email = screen.getByRole("textbox", { name: "Email address…" });
    fireEvent.change(email, { target: { value: "not-an-email" } });
    fireEvent.click(screen.getByRole("button", { name: "Share" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a valid email.");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(shared.add).not.toHaveBeenCalled();
  });
  it("keeps invitation and owner role changes unavailable to ordinary members", async () => {
    openDialog(false, "member");
    expect(screen.getByRole("button", { name: "Share" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Role for Owner" })).toBeDisabled();
    const memberRole = screen.getByRole("combobox", { name: "Role for Member" });
    expect(memberRole.querySelector('option[value="admin"]')).toBeNull();
    expect(memberRole.querySelector('option[value="leave"]')).toHaveTextContent("Leave planner");
  });
  it("rolls back a failed optimistic role change", async () => {
    let fail!: (reason: Error) => void;
    shared.update.mockImplementationOnce(
      () =>
        new Promise<void>((_, reject) => {
          fail = reject;
        })
    );
    openDialog();
    fireEvent.change(screen.getByRole("combobox", { name: "Role for Member" }), {
      target: { value: "admin" },
    });
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Role for Member" })).toHaveValue("admin")
    );
    await act(async () => fail(new Error("offline")));
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Role for Member" })).toHaveValue("member")
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Unable to update members");
  });
  it("navigates to the server-provided destination after leaving", async () => {
    openDialog(false, "member");
    fireEvent.change(screen.getByRole("combobox", { name: "Role for Member" }), {
      target: { value: "leave" },
    });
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
    openDialog();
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
    [
      { code: "USER_NOT_REGISTERED" },
      "This email has no account yet. Ask them to sign up first, then invite again.",
    ],
    [new Error("offline"), "We could not add this member. Please try again."],
  ] as const)(
    "keeps a failed invite editable and preserves its tier on retry: %s",
    async (error, message) => {
      shared.add.mockRejectedValueOnce(error);
      openDialog();
      const email = screen.getByRole("textbox", { name: "Email address…" });
      const role = screen.getByRole("combobox", { name: "Select member role" });
      const submit = screen.getByRole("button", { name: "Share" });
      fireEvent.change(role, { target: { value: "admin" } });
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
      expect(role).toHaveValue("admin");
      fireEvent.change(email, { target: { value: "another@example.com" } });
      await waitFor(() => expect(screen.queryByText("Member added.")).not.toBeInTheDocument());
    }
  );

  it("keeps member removal reversible until confirmed and preserves the member after failure", async () => {
    shared.remove.mockRejectedValueOnce(new Error("offline"));
    openDialog();
    fireEvent.change(screen.getByRole("combobox", { name: "Role for Member" }), {
      target: { value: "remove" },
    });
    expect(shared.remove).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(shared.remove).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("combobox", { name: "Role for Member" }), {
      target: { value: "remove" },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Remove member" }));
    await waitFor(() => expect(shared.remove).toHaveBeenCalledOnce());
    expect(await screen.findByRole("alertdialog", { name: "Remove member" })).toBeInTheDocument();
    expect(shared.client?.getQueryData<ShareMembersData>(["members"])?.members).toHaveLength(2);
  });
});
