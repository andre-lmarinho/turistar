import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { MapView } from "./MapView";
import { emptyDays, lisbon, lisbonDays } from "./stories.fixtures";

/** The map background is plain here: its images come from the app server, which Storybook does not run. */
const meta = {
  title: "App/Planner/MapView",
  component: MapView,
  args: { days: lisbonDays, destCoords: lisbon },
  decorators: [
    (Story) => (
      <div className="h-128 overflow-hidden rounded-xl border">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MapView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AllDays: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).findAllByRole("button", { name: /Day \d$/ })).resolves.toHaveLength(3);
  },
};

export const SelectedDay: Story = {
  args: { selectedDayId: lisbonDays[0].id },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).findAllByRole("button", { name: /Day 1$/ })).resolves.toHaveLength(2);
  },
};

export const NoMappedActivities: Story = {
  args: { days: emptyDays },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("button", { name: /Day \d$/ })).not.toBeInTheDocument();
  },
};
