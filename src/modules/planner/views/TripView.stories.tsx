import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { MapView } from "./MapView";
import { emptyDays, lisbon, lisbonDays, useStoryDays } from "./stories.fixtures";
import { ITINERARY_PANEL_ID, TripView } from "./TripView";

function TripViewStory(args: ComponentProps<typeof TripView>) {
  const { days, moveActivity } = useStoryDays(args.days);
  const [selectedDayId, setSelectedDayId] = useState(args.selectedDayId);
  return (
    <div className="relative isolate flex h-168 overflow-hidden rounded-xl border md:[--itinerary-width:clamp(18rem,28vw,27rem)]">
      <TripView
        days={days}
        selectedDayId={selectedDayId}
        onSelectDay={setSelectedDayId}
        onActivityMove={moveActivity}
      />
      <div className="hidden min-w-0 flex-1 md:block">
        <MapView
          days={days}
          destCoords={lisbon}
          selectedDayId={selectedDayId}
          coveredById={ITINERARY_PANEL_ID}
        />
      </div>
    </div>
  );
}

/** The itinerary over the map, as the planner shows them. */
const meta = {
  title: "App/Planner/TripView",
  component: TripView,
  parameters: { docs: { story: { inline: false, height: "46rem" } } },
  args: { days: lisbonDays, selectedDayId: null, onSelectDay: () => {}, onActivityMove: () => {} },
  render: (args) => <TripViewStory {...args} />,
} satisfies Meta<typeof TripView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AllDays: Story = {};

export const SelectedDay: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Day 2, Dec 8" }));
    const itinerary = within(canvas.getByRole("list", { name: "Days" }));
    await expect(itinerary.getByText("Belém Tower")).toBeVisible();
    await expect(itinerary.queryByText("Lunch at the market")).not.toBeInTheDocument();
  },
};

export const NoActivities: Story = {
  args: { days: emptyDays },
};

export const HiddenItinerary: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Hide itinerary" }));
    await expect(canvas.getByRole("button", { name: "Show itinerary" })).toBeVisible();
  },
};
