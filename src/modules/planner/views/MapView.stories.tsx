import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";
import { emptyDays, lisbon, lisbonDays } from "@/modules/planner/stories.fixtures";
import { MapView } from "./MapView";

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
    const canvas = within(canvasElement);
    await canvas.findByText("Activities with a location will appear here.");
    await expect(canvas.queryByRole("button", { name: /Day \d$/ })).not.toBeInTheDocument();
  },
};

/** A renamed activity keeps its marker, which shows the new name. */
export const RenamedActivity: Story = {
  render: (args) => {
    const [days, setDays] = useState(args.days);
    const rename = () =>
      setDays(([first, ...others]) => [
        { ...first, activities: first.activities.map((activity) => ({ ...activity, title: "Renamed" })) },
        ...others,
      ]);
    return (
      <>
        <button type="button" onClick={rename}>
          Rename
        </button>
        <MapView {...args} days={days} />
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Rename" }));
    await expect(canvas.findAllByRole("button", { name: /Renamed · Day 1$/ })).resolves.toHaveLength(2);
  },
};

export const ZoomOutToLimit: Story = {
  args: { days: emptyDays, destCoords: null },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const zoomOut = await canvas.findByRole("button", { name: "Zoom out" });
    await expect(zoomOut).toBeEnabled();
    await waitFor(
      () => {
        // Leaflet ignores a click during the animation of the last one.
        if (!canvasElement.querySelector(".leaflet-zoom-anim")) fireEvent.click(zoomOut, { shiftKey: true });
        expect(zoomOut).toBeDisabled();
      },
      { timeout: 10_000, interval: 100 }
    );
    await userEvent.click(canvas.getByRole("button", { name: "Zoom in" }));
    await waitFor(() => expect(zoomOut).toBeEnabled());
  },
};
