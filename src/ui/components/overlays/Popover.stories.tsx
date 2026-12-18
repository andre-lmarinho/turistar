import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";

import { Button } from "@/ui/components/button";
import { Popover, PopoverContent, PopoverTriggerButton } from "./Popover";

type StoryArgs = { title?: string; side: "top" | "right" | "bottom" | "left" };

const meta = {
  title: "UI/Popover",
  parameters: { docs: { story: { inline: false, height: "18rem" } } },
  args: { title: "Day notes", side: "bottom" },
  argTypes: { side: { control: "inline-radio", options: ["top", "right", "bottom", "left"] } },
  render: ({ title, side }) => (
    <div className="flex justify-center py-16">
      <Popover>
        <PopoverTriggerButton render={<Button variant="ghost" />}>Show notes</PopoverTriggerButton>
        <PopoverContent title={title} side={side} className="w-64">
          <p className="text-sm text-muted-foreground">Museums close early on Mondays.</p>
        </PopoverContent>
      </Popover>
    </div>
  ),
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

async function openPopover(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Show notes" }));
  return screen.findByRole("dialog");
}

export const WithTitle: Story = {
  play: async ({ canvasElement }) => {
    const popover = await openPopover(canvasElement);
    await expect(popover).toHaveAccessibleName("Day notes");
    await userEvent.click(within(popover).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  },
};

export const WithoutTitle: Story = {
  args: { title: undefined },
  play: async ({ canvasElement }) => {
    const popover = await openPopover(canvasElement);
    await expect(within(popover).queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  },
};
