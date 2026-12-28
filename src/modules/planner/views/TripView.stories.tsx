import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { useState } from "react";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";

import { toDayId } from "@/features/activity/lib/dayOperations";
import { IDEAS_ID } from "@/features/activity/types";
import {
  emptyDays,
  lisbon,
  lisbonDays,
  lisbonIdeas,
  lisbonStays,
  useStoryDays,
} from "@/modules/planner/stories.fixtures";
import { MapView } from "./MapView";
import { ITINERARY_PANEL_ID, TripView } from "./TripView";

function TripViewStory(args: ComponentProps<typeof TripView>) {
  const { days, ideas, moveActivity, moveActivities } = useStoryDays(args.days, args.ideas);
  const [selectedDayId, setSelectedDayId] = useState(args.selectedDayId);
  return (
    <div className="relative isolate flex h-168 overflow-hidden rounded-xl border">
      <TripView
        days={days}
        ideas={ideas}
        stays={args.stays}
        selectedDayId={selectedDayId}
        onSelectDay={setSelectedDayId}
        voting={args.voting}
        onActivityMove={moveActivity}
        onIdeasPlan={moveActivities}
      />
      <div className="hidden min-w-0 flex-1 md:block">
        <MapView
          days={days}
          ideas={ideas}
          stays={args.stays}
          destCoords={lisbon}
          selectedDayId={selectedDayId}
          coveredById={ITINERARY_PANEL_ID}
        />
      </div>
    </div>
  );
}

const today = toDayId(new Date());

/** The itinerary over the map, as the planner shows them. */
const meta = {
  title: "App/Planner/TripView",
  component: TripView,
  parameters: { docs: { story: { inline: false, height: "46rem" } } },
  args: {
    days: lisbonDays,
    ideas: lisbonIdeas,
    stays: [],
    selectedDayId: null,
    onSelectDay: () => {},
    onActivityMove: () => {},
    onIdeasPlan: () => {},
  },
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

export const Ideas: Story = {
  args: { selectedDayId: IDEAS_ID },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("combobox", { name: "Choose a day for Lisbon Oceanarium" }));
    await userEvent.click(await screen.findByRole("option", { name: "Tue, Dec 08" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: "Ideas (1)" })).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Day 2, Dec 8" }));
    await expect(canvas.getByText("Lisbon Oceanarium")).toBeVisible();
  },
};

const person = (displayName: string) => ({
  userId: displayName,
  tier: "member" as const,
  displayName,
  photoUrl: null,
});

/** The days are far away, because only days to come can get ideas. */
export const PlanMyDays: Story = {
  args: {
    selectedDayId: IDEAS_ID,
    days: lisbonDays.map((day, index) => ({ ...day, id: `9999-12-0${index + 1}` })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Plan my days" }));
    await waitFor(() =>
      expect(canvas.queryByRole("button", { name: "Plan my days" })).not.toBeInTheDocument()
    );
    await expect(canvas.queryByText("Lisbon Oceanarium")).not.toBeInTheDocument();
  },
};

export const Lodging: Story = {
  args: { stays: lisbonStays },
};

export const Votes: Story = {
  args: {
    selectedDayId: IDEAS_ID,
    voting: {
      viewerId: "Ana",
      votersOf: ({ id }) => (id === "fado" ? [] : ["Ana", "Bruno", "Clara", "Davi"].map(person)),
      onVote: () => {},
    },
  },
};

export const NoIdeas: Story = {
  args: { selectedDayId: IDEAS_ID, ideas: [] },
};

/** The times hold at any hour, so the story does not depend on when it runs. */
export const DuringTheTrip: Story = {
  args: {
    selectedDayId: today,
    days: [
      {
        id: today,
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
  args: { days: emptyDays, ideas: [] },
};

export const HiddenItinerary: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Hide itinerary" }));
    await expect(canvas.getByRole("button", { name: "Show itinerary" })).toBeVisible();
  },
};
