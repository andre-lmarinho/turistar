import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { formatDay } from "@/features/activity/lib/dayOperations";

import { MapView } from "./MapView";
import { emptyDays, lisbon, lisbonDays, useStoryDays } from "./stories.fixtures";
import { ITINERARY_PANEL_ID, TripView } from "./TripView";

function TripViewStory(args: ComponentProps<typeof TripView>) {
  const { days, moveActivity } = useStoryDays(args.days);
  const [selectedDayId, setSelectedDayId] = useState(args.selectedDayId);
  return (
    <div className="relative isolate flex h-168 overflow-hidden rounded-xl border">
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

const today = formatDay(new Date());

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

/** The times hold at any hour, so the story does not depend on when it runs. */
export const DuringTheTrip: Story = {
  args: {
    selectedDayId: today.id,
    days: [
      {
        ...today,
        activities: [
          { id: "breakfast", title: "Breakfast", startTime: "00:00", duration: 0.01 },
          { ...lisbonDays[0].activities[0], startTime: "23:59" },
          { id: "lunch", title: "Lunch at the market" },
        ],
      },
      { ...lisbonDays[1], id: "9999-12-31" },
    ],
  },
  play: async ({ canvasElement }) => {
    const link = await within(canvasElement).findByRole("link", { name: "Directions" });
    await expect(link).toBeVisible();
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
