import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpLink } from "@trpc/client";
import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps, ReactNode } from "react";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import superjson from "superjson";

import type { ShareMembersData } from "@/features/members/types";
import { descriptionLimit } from "@/features/plan/lib/tripSettings";
import messages from "@/i18n/locales/en.json";
import { trpc } from "@/trpc/react";
import { TripSettingsDialog } from "./TripSettingsDialog";

type MembersState = "ready" | "loading" | "error";
type StoryArgs = ComponentProps<typeof TripSettingsDialog> & {
  membersState?: MembersState;
};

const roster: ShareMembersData = {
  ownerId: "owner",
  members: [
    { userId: "owner", displayName: "Sam Rivera", tier: "admin", slug: null, avatarUrl: null },
    { userId: "member", displayName: "Alex Morgan", tier: "member", slug: null, avatarUrl: null },
  ],
};

function StoryProviders({ children, membersState }: { children: ReactNode; membersState: MembersState }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  const [client] = useState(() =>
    trpc.createClient({
      links: [
        httpLink({
          url: "/storybook",
          transformer: superjson,
          fetch: async (url) => {
            if (!String(url).includes("/viewer.members.get?")) {
              throw new Error("Storybook simulated mutation failure.");
            }
            if (membersState === "loading") return new Promise<Response>(() => {});
            if (membersState === "error") throw new Error("Storybook simulated members query failure.");
            return Response.json({ result: { data: superjson.serialize(roster) } });
          },
        }),
      ],
    })
  );
  return (
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      <trpc.Provider client={client} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </trpc.Provider>
    </NextIntlClientProvider>
  );
}

async function findDialog() {
  return within(await within(document.body).findByRole("dialog", { name: "Trip settings" }));
}

async function sharingDialog() {
  const dialog = await findDialog();
  await dialog.findByRole("combobox", { name: "Role for Alex Morgan" });
  return dialog;
}

const trip = {
  planId: "storybook",
  canManageMembers: true,
  viewerUserId: "owner",
  isOwner: true,
  isDemo: false,
  destination: "Rome",
};

const meta = {
  title: "App/Planner/TripSettingsDialog",
  component: TripSettingsDialog,
  args: {
    trip,
    title: "A trip to Rome",
    initialSection: "general",
    range: { from: new Date(2026, 11, 2), to: new Date(2026, 11, 5) },
    titleSaving: false,
    datesBusy: false,
    saveTitle: async () => true,
    onSaved: () => {},
    onClose: () => {},
    onRangeChange: (range) => Boolean(range.from && range.to),
    membersState: "ready",
  },
  render: ({ membersState = "ready", ...args }) => (
    <StoryProviders membersState={membersState}>
      <TripSettingsDialog {...args} />
    </StoryProviders>
  ),
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const General: Story = {
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.getByRole("textbox", { name: "Trip name" })).toHaveValue("A trip to Rome");
    await expect(dialog.getByRole("textbox", { name: "Description" })).toBeInTheDocument();
  },
};

export const GeneralValidationErrors: Story = {
  play: async () => {
    const dialog = await findDialog();
    await userEvent.clear(dialog.getByRole("textbox", { name: "Trip name" }));
    await userEvent.clear(dialog.getByRole("textbox", { name: "Destination" }));
    await userEvent.click(dialog.getByRole("button", { name: "Save changes" }));
    await expect(dialog.findByText(messages.chooseTripName)).resolves.toBeInTheDocument();
    await expect(dialog.findByText(messages.chooseDestination)).resolves.toBeInTheDocument();
  },
};

export const GeneralSaveFailure: Story = {
  play: async () => {
    const dialog = await findDialog();
    await userEvent.type(dialog.getByRole("textbox", { name: "Description" }), "Plan a food tour");
    await userEvent.click(dialog.getByRole("button", { name: "Save changes" }));
    await expect(dialog.findByRole("alert")).resolves.toHaveTextContent(messages.settingsSaveFailed);
  },
};

export const TravelDatesBusy: Story = {
  args: { datesBusy: true },
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.getByRole("button", { name: /Travel dates/ })).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Save changes" })).toBeDisabled();
  },
};

export const TravelDatesSyncFailed: Story = {
  args: { datesSyncFailed: true, onRangeChange: () => false },
  play: async () => {
    const dialog = await findDialog();
    await userEvent.click(dialog.getByRole("button", { name: /Travel dates/ }));
    const firstDate = document.querySelector<HTMLButtonElement>("button[data-day]:not([disabled])");
    if (!firstDate) throw new Error("TravelDatesSyncFailed could not find a calendar date.");
    const firstDateValue = firstDate.dataset.day;
    await userEvent.click(firstDate);
    const secondDate = [
      ...document.querySelectorAll<HTMLButtonElement>("button[data-day]:not([disabled])"),
    ].find((date) => date.dataset.day !== firstDateValue);
    if (!secondDate) throw new Error("TravelDatesSyncFailed could not find a second calendar date.");
    await userEvent.click(secondDate);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(dialog.getByRole("button", { name: "Save changes" }));
    await expect(dialog.findByRole("alert")).resolves.toHaveTextContent(messages.unsyncedChanges);
  },
};

export const DescriptionAtLimit: Story = {
  args: { trip: { ...trip, description: "x".repeat(descriptionLimit) } },
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.getByRole("textbox", { name: "Description" })).toHaveValue(
      "x".repeat(descriptionLimit)
    );
  },
};

export const AppearanceDefaultCover: Story = {
  args: { initialSection: "appearance" },
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.getByRole("img", { name: "Trip cover" })).toBeInTheDocument();
    await expect(dialog.getByText(messages.coverManagedHint)).toBeInTheDocument();
  },
};

export const AppearanceCustomCover: Story = {
  args: {
    initialSection: "appearance",
    trip: { ...trip, coverImage: "/images/demo-cover.jpg" },
  },
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.getByRole("img", { name: "Trip cover" })).toHaveAttribute(
      "src",
      "/images/demo-cover.jpg"
    );
  },
};

export const SharingAsOwner: Story = {
  args: { initialSection: "sharing" },
  play: async () => {
    const dialog = await sharingDialog();
    await expect(dialog.getByRole("button", { name: "Share" })).toBeEnabled();
    await expect(dialog.getByText("Sam Rivera (owner)")).toBeInTheDocument();
    await expect(dialog.getByText("Alex Morgan")).toBeInTheDocument();
  },
};

export const SharingAsMember: Story = {
  args: {
    initialSection: "sharing",
    trip: { ...trip, isOwner: false, canManageMembers: false, viewerUserId: "member" },
  },
  play: async () => {
    const dialog = await sharingDialog();
    await expect(dialog.queryByRole("textbox", { name: "Email address…" })).not.toBeInTheDocument();
    await expect(dialog.getByText(messages.onlyAdminsInvite)).toBeInTheDocument();
  },
};

export const SharingInDemo: Story = {
  args: {
    initialSection: "sharing",
    trip: { ...trip, isDemo: true },
  },
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.queryByRole("textbox", { name: "Email address…" })).not.toBeInTheDocument();
    await expect(dialog.getByText(messages.demoActionUnavailable)).toBeInTheDocument();
    await expect(dialog.queryByText("Alex Morgan")).not.toBeInTheDocument();
  },
};

export const MembersLoading: Story = {
  args: { initialSection: "sharing", membersState: "loading" },
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.findByText(messages.loadingMembers)).resolves.toBeInTheDocument();
  },
};

export const MembersLoadFailure: Story = {
  args: { initialSection: "sharing", membersState: "error" },
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.findByRole("alert")).resolves.toHaveTextContent(messages.unableToLoadMembers);
    await expect(dialog.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  },
};

export const InviteValidationError: Story = {
  args: { initialSection: "sharing" },
  play: async () => {
    const dialog = await sharingDialog();
    await userEvent.type(dialog.getByRole("textbox", { name: "Email address…" }), "not-an-email");
    await userEvent.click(dialog.getByRole("button", { name: "Share" }));
    await expect(dialog.findByRole("alert")).resolves.toHaveTextContent(messages.enterValidEmail);
  },
};

export const InviteFailure: Story = {
  args: { initialSection: "sharing" },
  play: async () => {
    const dialog = await sharingDialog();
    await userEvent.type(dialog.getByRole("textbox", { name: "Email address…" }), "alex@example.com");
    await userEvent.click(dialog.getByRole("button", { name: "Share" }));
    await expect(dialog.findByRole("alert")).resolves.toHaveTextContent(messages.addMemberFailed);
  },
};

export const MemberRoleUpdateFailure: Story = {
  args: { initialSection: "sharing" },
  play: async () => {
    const dialog = await sharingDialog();
    await userEvent.selectOptions(dialog.getByRole("combobox", { name: "Role for Alex Morgan" }), "admin");
    await expect(dialog.findByRole("alert")).resolves.toHaveTextContent(messages.unableToUpdateMembers);
    await expect(dialog.getByRole("combobox", { name: "Role for Alex Morgan" })).toHaveValue("member");
  },
};

export const DiscardUnsavedChanges: Story = {
  play: async () => {
    const dialog = await findDialog();
    await userEvent.type(dialog.getByRole("textbox", { name: "Description" }), "Unsaved notes");
    await userEvent.keyboard("{Escape}");
    const discard = within(
      await within(document.body).findByRole("dialog", { name: messages.discardSettingsTitle })
    );
    await expect(discard.getByText(messages.discardSettings)).toBeInTheDocument();
    await userEvent.click(discard.getByRole("button", { name: messages.discardAction }));
  },
};
