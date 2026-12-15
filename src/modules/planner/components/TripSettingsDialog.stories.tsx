import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpLink } from "@trpc/client";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import superjson from "superjson";

import { descriptionLimit } from "@/features/plan/lib/tripSettings";
import messages from "@/i18n/locales/en.json";
import { trpc } from "@/trpc/react";
import { TripSettingsDialog } from "./TripSettingsDialog";

function StoryProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  const [client] = useState(() =>
    trpc.createClient({
      links: [
        httpLink({
          url: "/storybook",
          transformer: superjson,
          fetch: async () => {
            throw new Error("Storybook simulated mutation failure.");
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
    range: { from: new Date(2026, 11, 2), to: new Date(2026, 11, 5) },
    datesBusy: false,
    onSaved: () => {},
    onClose: () => {},
    onRangeChange: (range) => Boolean(range.from && range.to),
  },
  render: (args) => (
    <StoryProviders>
      <TripSettingsDialog {...args} />
    </StoryProviders>
  ),
} satisfies Meta<typeof TripSettingsDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.getByRole("textbox", { name: "Destination" })).toHaveValue("Rome");
    await expect(dialog.getByRole("textbox", { name: "Description" })).toBeInTheDocument();
  },
};

export const ValidationErrors: Story = {
  play: async () => {
    const dialog = await findDialog();
    await userEvent.clear(dialog.getByRole("textbox", { name: "Destination" }));
    await expect(dialog.findByText(messages.chooseDestination)).resolves.toBeInTheDocument();
  },
};

export const SaveFailure: Story = {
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

export const TravelDatesRejected: Story = {
  args: { onRangeChange: () => false },
  play: async () => {
    const dialog = await findDialog();
    await userEvent.click(dialog.getByRole("button", { name: /Travel dates/ }));
    const firstDate = document.querySelector<HTMLButtonElement>("button[data-day]:not([disabled])");
    if (!firstDate) throw new Error("TravelDatesRejected could not find a calendar date.");
    const firstDateValue = firstDate.dataset.day;
    await userEvent.click(firstDate);
    const secondDate = [
      ...document.querySelectorAll<HTMLButtonElement>("button[data-day]:not([disabled])"),
    ].find((date) => date.dataset.day !== firstDateValue);
    if (!secondDate) throw new Error("TravelDatesRejected could not find a second calendar date.");
    await userEvent.click(secondDate);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(dialog.getByRole("button", { name: "Save changes" }));
    await expect(dialog.findByRole("alert")).resolves.toHaveTextContent(messages.settingsSaveFailed);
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

export const DiscardUnsavedChanges: Story = {
  play: async () => {
    const dialog = await findDialog();
    await userEvent.type(dialog.getByRole("textbox", { name: "Description" }), "Unsaved notes");
    await userEvent.keyboard("{Escape}");
    const discard = within(
      await within(document.body).findByRole("alertdialog", { name: messages.discardSettingsTitle })
    );
    await expect(discard.getByText(messages.discardSettings)).toBeInTheDocument();
    await userEvent.click(discard.getByRole("button", { name: messages.discardAction }));
  },
};
