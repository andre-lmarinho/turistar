import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";

import { Button } from "@/ui/components/button";
import { Tooltip } from "./Tooltip";

const meta = {
  title: "UI/Tooltip",
  component: Tooltip,
  parameters: { docs: { story: { inline: false, height: "12rem" } } },
  args: {
    content: "Only admins can invite",
    position: "top",
    children: <Button variant="ghost">Invite</Button>,
  },
  argTypes: {
    children: { control: false },
    position: { control: "inline-radio", options: ["top", "right", "bottom", "left"] },
  },
  render: (args) => (
    <div className="flex justify-center py-12">
      <Tooltip {...args} />
    </div>
  ),
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OnHover: Story = {
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", { name: "Invite" });
    await userEvent.hover(button);
    await expect(screen.findByRole("tooltip")).resolves.toHaveTextContent("Only admins can invite");
    await userEvent.unhover(button);
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
  },
};

export const OnFocus: Story = {
  args: { position: "bottom" },
  play: async () => {
    await userEvent.tab();
    await expect(screen.findByRole("tooltip")).resolves.toHaveTextContent("Only admins can invite");
  },
};
