import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTRPCClient, httpLink } from "@trpc/client";
import type { ComponentProps, ReactNode } from "react";
import { useState } from "react";
import { expect, screen, userEvent, within } from "storybook/test";
import superjson from "superjson";

import type { ShareMembersData } from "@/features/members/types";
import messages from "@/i18n/locales/en.json";
import { TRPCProvider } from "@/trpc/client";
import type { AppRouter } from "@/trpc/server/routers/_app";
import { ShareDialog } from "./ShareDialog";

type MembersState = "ready" | "loading" | "error";
type StoryArgs = ComponentProps<typeof ShareDialog> & {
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
    createTRPCClient<AppRouter>({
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
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={client} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  );
}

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
  parameters: { docs: { story: { inline: false, height: "36rem" } } },
  args: {
    trip,
    onClose: () => {},
    membersState: "ready",
  },
  render: ({ membersState = "ready", ...args }) => (
    <StoryProviders membersState={membersState}>
      <ShareDialog {...args} />
    </StoryProviders>
  ),
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SharingAsOwner: Story = {
  play: async () => {
    const dialog = await sharingDialog();
    await expect(dialog.getByRole("button", { name: "Share" })).toBeEnabled();
    await expect(dialog.getByText("Sam Rivera (owner)")).toBeInTheDocument();
    await expect(dialog.getByText("Alex Morgan")).toBeInTheDocument();
  },
};

export const SharingAsMember: Story = {
  args: {
    trip: { ...trip, canManageMembers: false, viewerUserId: "member" },
  },
  play: async () => {
    const dialog = await sharingDialog();
    await expect(dialog.queryByRole("textbox", { name: "Email address…" })).not.toBeInTheDocument();
    await expect(dialog.getByText(messages.onlyAdminsInvite)).toBeInTheDocument();
  },
};

export const SharingInDemo: Story = {
  args: {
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
  args: { membersState: "loading" },
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.findByText(messages.loadingMembers)).resolves.toBeInTheDocument();
  },
};

export const MembersLoadFailure: Story = {
  args: { membersState: "error" },
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.findByRole("alert")).resolves.toHaveTextContent(messages.unableToLoadMembers);
    await expect(dialog.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  },
};

export const InviteValidationError: Story = {
  play: async () => {
    const dialog = await sharingDialog();
    await userEvent.type(dialog.getByRole("textbox", { name: "Email address…" }), "not-an-email");
    await userEvent.click(dialog.getByRole("button", { name: "Share" }));
    await expect(dialog.findByRole("alert")).resolves.toHaveTextContent(messages.enterValidEmail);
  },
};

export const InviteFailure: Story = {
  play: async () => {
    const dialog = await sharingDialog();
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
