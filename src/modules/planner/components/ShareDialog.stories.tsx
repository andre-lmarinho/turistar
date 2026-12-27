import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, within } from "storybook/test";

import type { ShareMembersData } from "@/features/members/types";
import messages from "@/i18n/locales/en.json";
import { ShareDialog } from "./ShareDialog";

const roster: ShareMembersData = {
  ownerId: "owner",
  members: [
    { userId: "owner", displayName: "Sam Rivera", photoUrl: null, tier: "admin" },
    { userId: "member", displayName: "Alex Morgan", photoUrl: null, tier: "member" },
  ],
  inviteToken: null,
};

async function findDialog() {
  return within(await within(document.body).findByRole("dialog", { name: "Share planner" }));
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
  isDemo: false,
};

const meta = {
  title: "App/Planner/ShareDialog",
  component: ShareDialog,
  parameters: {
    docs: { story: { inline: false, height: "36rem" } },
    trpc: { "viewer.members.get": () => roster },
  },
  args: {
    trip,
    onClose: () => {},
  },
} satisfies Meta<typeof ShareDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SharingAsOwner: Story = {
  play: async () => {
    const dialog = await sharingDialog();
    await expect(dialog.getByRole("button", { name: messages.copyInviteLink })).toBeEnabled();
    await expect(dialog.queryByRole("button", { name: messages.turnOffInviteLink })).not.toBeInTheDocument();
    await expect(dialog.getByText("Sam Rivera (owner)")).toBeInTheDocument();
    await expect(dialog.getByText("Alex Morgan")).toBeInTheDocument();
  },
};

export const LinkActive: Story = {
  parameters: { trpc: { "viewer.members.get": () => ({ ...roster, inviteToken: "token-1" }) } },
  play: async () => {
    const dialog = await sharingDialog();
    await userEvent.click(dialog.getByRole("button", { name: messages.turnOffInviteLink }));
    await screen.findByText(messages.turnOffInviteLinkConfirm);
  },
};

export const SharingAsMember: Story = {
  args: {
    trip: { ...trip, canManageMembers: false, viewerUserId: "member" },
  },
  play: async () => {
    const dialog = await sharingDialog();
    await expect(dialog.queryByRole("button", { name: messages.copyInviteLink })).not.toBeInTheDocument();
    await expect(dialog.queryByRole("button", { name: messages.inviteByEmail })).not.toBeInTheDocument();
    await expect(dialog.getByText(messages.onlyAdminsInvite)).toBeInTheDocument();
  },
};

export const SharingInDemo: Story = {
  args: {
    trip: { ...trip, isDemo: true, canManageMembers: false },
  },
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.queryByRole("button", { name: messages.copyInviteLink })).not.toBeInTheDocument();
    await expect(dialog.queryByRole("button", { name: messages.inviteByEmail })).not.toBeInTheDocument();
    await expect(dialog.getByText(messages.demoInvite)).toBeInTheDocument();
    await expect(await dialog.findByText(/^Alex Morgan/)).toBeInTheDocument();
  },
};

export const MembersLoading: Story = {
  parameters: { trpc: { "viewer.members.get": () => new Promise(() => {}) } },
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.findByText(messages.loadingMembers)).resolves.toBeInTheDocument();
  },
};

export const MembersLoadFailure: Story = {
  parameters: {
    trpc: {
      "viewer.members.get": () => {
        throw new Error("Storybook simulated members query failure.");
      },
    },
  },
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.findByRole("alert")).resolves.toHaveTextContent(messages.unableToLoadMembers);
    await expect(dialog.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  },
};

export const InviteValidationError: Story = {
  play: async () => {
    const dialog = await sharingDialog();
    await userEvent.click(dialog.getByRole("button", { name: messages.inviteByEmail }));
    await userEvent.type(dialog.getByRole("textbox", { name: "Email address…" }), "not-an-email");
    await userEvent.click(dialog.getByRole("button", { name: "Share" }));
    await expect(dialog.findByRole("alert")).resolves.toHaveTextContent(messages.emailInvalid);
  },
};

export const InviteFailure: Story = {
  play: async () => {
    const dialog = await sharingDialog();
    await userEvent.click(dialog.getByRole("button", { name: messages.inviteByEmail }));
    await userEvent.type(dialog.getByRole("textbox", { name: "Email address…" }), "alex@example.com");
    await userEvent.click(dialog.getByRole("button", { name: "Share" }));
    await screen.findByText(messages.addMemberFailed);
  },
};

export const MemberRoleUpdateFailure: Story = {
  play: async () => {
    const dialog = await sharingDialog();
    await userEvent.click(dialog.getByRole("combobox", { name: "Role for Alex Morgan" }));
    await userEvent.click(await screen.findByRole("option", { name: messages.roleAdmin }));
    await screen.findByText(messages.unableToUpdateMembers);
    await expect(dialog.getByRole("combobox", { name: "Role for Alex Morgan" })).toHaveTextContent(
      messages.roleMember
    );
  },
};
