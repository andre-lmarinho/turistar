import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpLink } from "@trpc/client";
import { NextIntlClientProvider } from "next-intl";
import { type ReactNode, useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import superjson from "superjson";

import type { ShareMembersData } from "@/features/members/types";
import messages from "@/i18n/locales/en.json";
import { trpc } from "@/trpc/react";
import { SharePlannerDialog } from "./SharePlannerDialog";

const roster: ShareMembersData = {
  ownerId: "owner",
  members: [
    { userId: "owner", displayName: "Sam", tier: "admin", slug: null, avatarUrl: null },
    { userId: "member", displayName: "Alex", tier: "member", slug: null, avatarUrl: null },
  ],
};

function StoryProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const [client] = useState(() =>
    trpc.createClient({
      links: [
        httpLink({
          url: "/storybook",
          transformer: superjson,
          fetch: async (url) => {
            if (!String(url).includes("/viewer.members.get?")) throw new Error("Storybook mutation failure");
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

async function openDialog(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Share planner" }));
  const dialog = within(await within(document.body).findByRole("dialog", { name: "Share planner" }));
  await dialog.findByRole("combobox", { name: "Role for Alex" });
  return dialog;
}

const meta = {
  title: "App/Planner/SharePlannerDialog",
  component: SharePlannerDialog,
  args: { planId: "storybook", canManageMembers: true, viewerUserId: "owner" },
  decorators: [
    (Story) => (
      <StoryProviders>
        <Story />
      </StoryProviders>
    ),
  ],
} satisfies Meta<typeof SharePlannerDialog>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Admin: Story = {
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await expect(dialog.getByRole("button", { name: "Share" })).toBeEnabled();
  },
};

export const Member: Story = {
  args: { canManageMembers: false, viewerUserId: "member" },
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await expect(dialog.getByRole("button", { name: "Share" })).toBeDisabled();
  },
};

export const InviteFailure: Story = {
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await userEvent.type(dialog.getByRole("textbox", { name: "Email address…" }), "alex@example.com");
    await userEvent.click(dialog.getByRole("button", { name: "Share" }));
    await expect(await dialog.findByRole("alert")).toHaveTextContent(messages.addMemberFailed);
  },
};
