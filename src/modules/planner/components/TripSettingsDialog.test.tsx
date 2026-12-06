import type { QueryClient, UseMutationOptions } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AddMemberResult, ShareMembersData, ShareTier } from "@/features/members/types";
import { DEFAULT_PLAN_COVER_IMAGE } from "@/features/plan/config";
import type { PlannerExperience } from "@/features/plan/services/PlanService";
import type { TripUpdate } from "@/features/plan/types";

import { TripSettingsDialog } from "./TripSettingsDialog";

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
  updatePlan: vi.fn<(input: TripUpdate) => Promise<void>>(),
  deletePlan: vi.fn<(input: { planId: string }) => Promise<string>>(),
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

vi.mock("@/features/search/components/PlaceSearchInput", () => ({
  PlaceSearchInput: ({
    id,
    value,
    onChange,
    disabled,
  }: {
    id: string;
    value: string;
    onChange: (place: string | Record<string, unknown>) => void;
    disabled?: boolean;
  }) => (
    <>
      <input id={id} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
      <button
        type="button"
        disabled={disabled}
        onClick={() =>
          onChange({
            name: "Porto, Norte, Portugal",
            latitude: 41.15,
            longitude: -8.61,
            countryCode: "PT",
          })
        }>
        Pick suggestion
      </button>
    </>
  ),
}));

vi.mock("@/ui/components/inputs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/ui/components/inputs")>()),
  DateRangePicker: ({ onChange }: { onChange: (range: { from: Date; to: Date }) => void }) => (
    <button type="button" onClick={() => onChange({ from: new Date(2026, 5, 1), to: new Date(2026, 5, 4) })}>
      Select dates
    </button>
  ),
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
        plan: {
          update: {
            useMutation: () => useMutation({ mutationFn: (input: TripUpdate) => shared.updatePlan(input) }),
          },
          delete: {
            useMutation: () =>
              useMutation({ mutationFn: (input: { planId: string }) => shared.deletePlan(input) }),
          },
        },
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

const baseTrip: PlannerExperience = {
  planId: "plan-1",
  destination: "Lisbon",
  title: "Trip",
  description: "Notes",
  coverImage: null,
  coordinates: { lat: 38.7, lng: -9.1 },
  viewerUserId: "owner",
  isDemo: false,
  isOwner: true,
  canManageMembers: true,
};

type SettingsProps = Parameters<typeof TripSettingsDialog>[0];

function renderSettings(overrides: Partial<SettingsProps> = {}) {
  const props: SettingsProps = {
    trip: baseTrip,
    initialSection: "general",
    title: "Trip",
    titleSaving: false,
    saveTitle: vi.fn().mockResolvedValue(true),
    datesBusy: false,
    onRangeChange: vi.fn().mockReturnValue(true),
    onSaved: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  const view = render(<TripSettingsDialog {...props} />);
  return { ...props, rerender: view.rerender };
}

function renderSharing({
  canManageMembers = true,
  viewerUserId = "owner",
  isDemo = false,
}: {
  canManageMembers?: boolean;
  viewerUserId?: string | null;
  isDemo?: boolean;
} = {}) {
  return renderSettings({
    initialSection: "sharing",
    trip: { ...baseTrip, canManageMembers, viewerUserId, isDemo },
  });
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
  shared.updatePlan.mockReset().mockResolvedValue(undefined);
  shared.deletePlan.mockReset().mockResolvedValue("/");
  shared.queryEnabled = false;
  shared.membersError = false;
  shared.membersFetches = 0;
  shared.push.mockClear();
  shared.refresh.mockClear();
});

describe("TripSettingsDialog general", () => {
  it("saves only the changed description and reports success", async () => {
    const props = renderSettings();
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Walk the old city" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(shared.updatePlan).toHaveBeenCalledWith({
        planId: "plan-1",
        destination: undefined,
        description: "Walk the old city",
      })
    );
    expect(props.onSaved).toHaveBeenCalledWith({ description: "Walk the old city" });
    expect(await screen.findByRole("status")).toHaveTextContent("Changes saved.");
  });

  it("saves a free-text destination without reusing the old coordinates", async () => {
    const props = renderSettings();
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Porto" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(shared.updatePlan).toHaveBeenCalledWith({
        planId: "plan-1",
        destination: { name: "Porto" },
        description: undefined,
      })
    );
    expect(props.onSaved).toHaveBeenCalledWith({ destination: "Porto", coordinates: undefined });
  });

  it("keeps the exact place data when a suggestion is selected", async () => {
    const props = renderSettings();
    fireEvent.click(screen.getByRole("button", { name: "Pick suggestion" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(shared.updatePlan).toHaveBeenCalledWith({
        planId: "plan-1",
        destination: {
          name: "Porto, Norte, Portugal",
          latitude: 41.15,
          longitude: -8.61,
          country: "PT",
          countryCode: "PT",
        },
        description: undefined,
      })
    );
    expect(props.onSaved).toHaveBeenCalledWith({
      destination: "Porto, Norte, Portugal",
      coordinates: { lat: 41.15, lng: -8.61 },
    });
  });

  it("requires a destination before saving", async () => {
    renderSettings();
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "   " } });

    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    expect(await screen.findByText("Please choose a destination.")).toBeInTheDocument();
  });

  it("uses the title callback and stops when the title is not saved", async () => {
    const saveTitle = vi.fn().mockResolvedValue(undefined);
    renderSettings({ saveTitle });
    fireEvent.change(screen.getByLabelText("Trip name"), { target: { value: "New trip" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(saveTitle).toHaveBeenCalledWith("New trip"));
    expect(shared.updatePlan).not.toHaveBeenCalled();
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to save your settings.");
  });

  it("queues date changes and reports sync state", async () => {
    const onRangeChange = vi.fn().mockReturnValue(true);
    const props = renderSettings({ onRangeChange });
    fireEvent.click(screen.getByRole("button", { name: "Select dates" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(onRangeChange).toHaveBeenCalledWith({
        from: new Date(2026, 5, 1),
        to: new Date(2026, 5, 4),
      })
    );
    expect(props.onSaved).not.toHaveBeenCalled();
    expect(await screen.findByRole("status")).toHaveTextContent("Changes saved.");
  });

  it("reports queued date changes while they sync", async () => {
    const props = renderSettings();
    fireEvent.click(screen.getByRole("button", { name: "Select dates" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(props.onRangeChange).toHaveBeenCalledOnce());

    props.rerender(<TripSettingsDialog {...props} datesBusy={true} />);
    expect(screen.getByRole("status")).toHaveTextContent("Date changes queued for sync.");
  });

  it("keeps the settings open when a date change cannot be queued", async () => {
    renderSettings({ onRangeChange: vi.fn().mockReturnValue(false) });
    fireEvent.click(screen.getByRole("button", { name: "Select dates" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to save your settings.");
    expect(screen.getByRole("dialog", { name: "Trip settings" })).toBeInTheDocument();
  });

  it("does not resend an already saved title when metadata fails", async () => {
    const saveTitle = vi.fn().mockResolvedValue(true);
    shared.updatePlan.mockRejectedValueOnce(new Error("offline"));
    const props = renderSettings({ saveTitle });
    fireEvent.change(screen.getByLabelText("Trip name"), { target: { value: "New trip" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Walk the old city" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to save your settings.");
    expect(saveTitle).toHaveBeenCalledWith("New trip");

    props.rerender(<TripSettingsDialog {...props} title="New trip" />);
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(shared.updatePlan).toHaveBeenCalledTimes(2));
    expect(saveTitle).toHaveBeenCalledTimes(1);
  });

  it("keeps drafts across sections and saves only the active section", async () => {
    renderSettings();
    const description = screen.getByLabelText("Description");
    fireEvent.change(description, { target: { value: "Walk the old city" } });

    fireEvent.click(screen.getByRole("button", { name: "Appearance" }));
    expect(screen.getByRole("img", { name: "Trip cover" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "General" }));

    expect(screen.getByLabelText("Description")).toHaveValue("Walk the old city");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(shared.updatePlan).toHaveBeenCalledWith({
        planId: "plan-1",
        destination: undefined,
        description: "Walk the old city",
      })
    );
  });

  it("shows unsynced date changes instead of claiming success", async () => {
    renderSettings({ datesSyncFailed: true });
    fireEvent.click(screen.getByRole("button", { name: "Select dates" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Some changes haven't been saved yet. Your edits are still visible."
    );
  });
});

describe("TripSettingsDialog appearance", () => {
  it("shows the saved cover without an editable URL field", () => {
    const url = "https://images.unsplash.com/photo-1501785888041-af3ef285b470";
    renderSettings({ trip: { ...baseTrip, coverImage: url } });
    fireEvent.click(screen.getByRole("button", { name: "Appearance" }));

    expect(screen.getByRole("img", { name: "Trip cover" })).toHaveAttribute("src", url);
    expect(screen.queryByRole("textbox", { name: "Cover image URL" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove photo" })).not.toBeInTheDocument();
    expect(screen.getByText("Cover image editing is not available yet.")).toBeInTheDocument();
  });

  it("falls back to the default cover", () => {
    renderSettings({ trip: { ...baseTrip, coverImage: null } });
    fireEvent.click(screen.getByRole("button", { name: "Appearance" }));

    expect(screen.getByRole("img", { name: "Trip cover" })).toHaveAttribute("src", DEFAULT_PLAN_COVER_IMAGE);
  });
});

describe("TripSettingsDialog closing and deletion", () => {
  it("closes immediately without changes", () => {
    const props = renderSettings();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(props.onClose).toHaveBeenCalledOnce();
  });

  it("keeps the draft on cancel and discards it on confirmation", async () => {
    const props = renderSettings();
    const description = screen.getByLabelText("Description");
    fireEvent.change(description, { target: { value: "Unsaved draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    const discard = await screen.findByRole("alertdialog", { name: "Discard changes?" });
    fireEvent.click(within(discard).getByRole("button", { name: "Cancel" }));
    expect(props.onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Description")).toHaveValue("Unsaved draft");

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog", { name: "Discard changes?" })).getByRole("button", {
        name: "Discard",
      })
    );
    expect(props.onClose).toHaveBeenCalledOnce();
  });

  it("hides deletion from planners the viewer does not own", () => {
    renderSettings({ trip: { ...baseTrip, isOwner: false } });
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  });

  it("deletes the planner after confirmation", async () => {
    renderSettings();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Delete planner" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(shared.deletePlan).toHaveBeenCalledWith({ planId: "plan-1" }));
    await waitFor(() => expect(shared.push).toHaveBeenCalledWith("/"));
    expect(shared.refresh).toHaveBeenCalledOnce();
  });

  it("allows general edits and deletion in the demo", async () => {
    renderSettings({ trip: { ...baseTrip, isDemo: true } });

    const destination = screen.getByLabelText("Destination");
    const description = screen.getByLabelText("Description");
    const title = screen.getByLabelText("Trip name");
    expect(destination).toBeEnabled();
    expect(description).toBeEnabled();
    expect(title).toBeEnabled();
    fireEvent.change(destination, { target: { value: "Kyoto" } });
    fireEvent.change(description, { target: { value: "Explore the old city" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(shared.updatePlan).toHaveBeenCalledWith({
        planId: "plan-1",
        destination: { name: "Kyoto" },
        description: "Explore the old city",
      })
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByRole("alertdialog", { name: "Delete planner" })).toBeInTheDocument();
  });

  it("hides member management and loading members for the demo", () => {
    renderSettings({
      initialSection: "sharing",
      trip: { ...baseTrip, isDemo: true },
    });

    expect(screen.queryByLabelText("Email address…")).not.toBeInTheDocument();
    expect(screen.queryByText("Invite people and manage planner members.")).not.toBeInTheDocument();
    expect(screen.getByText("Unavailable in demo mode")).toBeInTheDocument();
    expect(shared.queryEnabled).toBe(false);
    expect(screen.queryByRole("combobox", { name: "Role for Owner" })).not.toBeInTheDocument();
  });
});

describe("TripSettingsDialog sharing", () => {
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

  it("loads members only while the sharing section is active", async () => {
    renderSettings();
    expect(shared.queryEnabled).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Sharing" }));
    await waitFor(() => expect(shared.queryEnabled).toBe(true));
  });

  it("shows translated role labels in the invitation selector", () => {
    renderSharing();

    expect(screen.getByRole("combobox", { name: "Select member role" })).toHaveValue("member");
    expect(screen.getAllByRole("option", { name: "Admin" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("option", { name: "Member" }).length).toBeGreaterThan(0);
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
    expect(screen.queryByText("Invite people and manage planner members.")).not.toBeInTheDocument();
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
    renderSharing();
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
    const memberRole = screen.getByRole("combobox", { name: "Role for Member" });
    const memberRow = memberRole.closest(".flex.items-center.justify-between");
    expect(memberRow).toContainElement(screen.getByRole("alert"));
    expect(memberRow).toHaveTextContent("Unable to update members");
  });

  it("navigates to the server-provided destination after leaving", async () => {
    renderSharing({ canManageMembers: false, viewerUserId: "member" });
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
    [
      { code: "USER_NOT_REGISTERED" },
      "This email has no account yet. Ask them to sign up first, then invite again.",
    ],
    [new Error("offline"), "We could not add this member. Please try again."],
  ] as const)(
    "keeps a failed invite editable and preserves its tier on retry: %s",
    async (error, message) => {
      shared.add.mockRejectedValueOnce(error);
      renderSharing();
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
    renderSharing();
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
