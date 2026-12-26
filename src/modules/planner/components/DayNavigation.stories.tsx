import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import type { DayPlan } from "@/features/activity/types";
import { lisbonDays } from "@/modules/planner/views/stories.fixtures";
import { DayNavigation } from "./DayNavigation";

type StoryArgs = { days: DayPlan[]; ideaCount: number };

function DayNavigationStory({ days, ideaCount }: StoryArgs) {
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);
  return (
    <DayNavigation
      days={days}
      ideaCount={ideaCount}
      selectedDayId={selectedDayId}
      onSelectDay={setSelectedDayId}
    />
  );
}

const meta = {
  title: "App/Planner/DayNavigation",
  component: DayNavigationStory,
  parameters: { docs: { story: { inline: false, height: "6rem" } } },
  args: { days: lisbonDays, ideaCount: 3 },
} satisfies Meta<typeof DayNavigationStory>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AllDays: Story = {
  play: async ({ canvasElement }) => {
    const days = within(within(canvasElement).getByRole("navigation", { name: "Days" }));
    await expect(days.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    await expect(days.getAllByRole("button")).toHaveLength(lisbonDays.length + 2);
  },
};

export const SelectDay: Story = {
  play: async ({ canvasElement }) => {
    const days = within(within(canvasElement).getByRole("navigation", { name: "Days" }));
    const first = days.getByRole("button", { name: /^Day 1,/ });
    await userEvent.click(first);
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await expect(days.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "false");
  },
};

/** All would show the same as the only day, so it is left out. */
export const OneDay: Story = {
  args: { days: lisbonDays.slice(0, 1), ideaCount: 0 },
  play: async ({ canvasElement }) => {
    const buttons = within(canvasElement).getAllByRole("button");
    await expect(buttons.map((button) => button.textContent)).toEqual(["Ideas", "Day 1"]);
    await expect(buttons[1]).toHaveAttribute("aria-pressed", "true");
  },
};
