import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { BoardView } from "./BoardView";
import { emptyDays, lisbonDays, useStoryDays } from "./stories.fixtures";

function BoardViewStory({ days: initialDays }: ComponentProps<typeof BoardView>) {
  const { days, moveActivity } = useStoryDays(initialDays);
  return (
    <div className="flex h-128 overflow-hidden rounded-xl border">
      <BoardView days={days} onActivityMove={moveActivity} />
    </div>
  );
}

const meta = {
  title: "App/Planner/BoardView",
  component: BoardView,
  args: { days: lisbonDays, onActivityMove: () => {} },
  render: (args) => <BoardViewStory {...args} />,
} satisfies Meta<typeof BoardView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const NoActivities: Story = {
  args: { days: emptyDays },
};

export const LongTrip: Story = {
  args: {
    days: Array.from({ length: 10 }, (_, index) => ({
      id: `2026-11-${String(index + 7).padStart(2, "0")}`,
      label: `Day ${index + 1}`,
      activities: [{ id: `walk-${index}`, title: `City walk ${index + 1}` }],
    })),
  },
};

export const MoveActivity: Story = {
  play: async ({ canvasElement }) => {
    const [firstDay, secondDay] = within(
      within(canvasElement).getByRole("list", { name: "Days" })
    ).getAllByRole("listitem");
    within(firstDay).getByRole("button", { name: "Reorder activity: Lunch at the market" }).focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard(" ");
    await waitFor(() => expect(within(secondDay).getByText("Lunch at the market")).toBeInTheDocument());
  },
};
