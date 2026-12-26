import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, within } from "storybook/test";

import { MAX_DESCRIPTION_LENGTH, type PlannerExperience } from "@/features/plan/types";
import messages from "@/i18n/locales/en.json";
import { TripSettingsDialog } from "./TripSettingsDialog";

async function findDialog() {
  return within(await within(document.body).findByRole("dialog", { name: "Trip settings" }));
}

const trip: PlannerExperience = {
  planId: "storybook",
  canManageMembers: true,
  viewerUserId: "owner",
  isOwner: true,
  isDemo: false,
  title: "Rome with friends",
  destination: "Rome",
  description: null,
  currency: "USD",
  coordinates: null,
  initialItinerary: { days: [], ideas: [], version: 0 },
  initialEntries: [],
  loadedAt: "2026-09-10T12:00:00.000Z",
};

const meta = {
  title: "App/Planner/TripSettingsDialog",
  component: TripSettingsDialog,
  parameters: { docs: { story: { inline: false, height: "36rem" } } },
  args: {
    trip,
    range: { from: new Date(2026, 11, 2), to: new Date(2026, 11, 5) },
    datesBusy: false,
    onSaved: () => {},
    onClose: () => {},
    onRangeChange: (range) => Boolean(range.from && range.to),
  },
} satisfies Meta<typeof TripSettingsDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.getByRole("combobox", { name: "Destination" })).toHaveValue("Rome");
    await expect(dialog.getByRole("textbox", { name: "Description" })).toBeInTheDocument();
  },
};

export const ValidationErrors: Story = {
  play: async () => {
    const dialog = await findDialog();
    await userEvent.clear(dialog.getByRole("combobox", { name: "Destination" }));
    await expect(dialog.findByText(messages.chooseDestination)).resolves.toBeInTheDocument();
  },
};

export const SaveFailure: Story = {
  play: async () => {
    const dialog = await findDialog();
    await userEvent.type(dialog.getByRole("textbox", { name: "Description" }), "Plan a food tour");
    await userEvent.click(dialog.getByRole("button", { name: "Save changes" }));
    await screen.findByText(messages.settingsSaveFailed);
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
    await screen.findByText(messages.settingsSaveFailed);
  },
};

export const DescriptionAtLimit: Story = {
  args: { trip: { ...trip, description: "x".repeat(MAX_DESCRIPTION_LENGTH) } },
  play: async () => {
    const dialog = await findDialog();
    await expect(dialog.getByRole("textbox", { name: "Description" })).toHaveValue(
      "x".repeat(MAX_DESCRIPTION_LENGTH)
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
