import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ReactNode } from "react";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";

import { Button } from "@/ui/components/button";
import { createDialog, Dialog, DialogContent, DialogHeader } from "./Dialog";

const renameDialog = createDialog();

type StoryArgs = { title: string; description: string; children?: ReactNode };

const meta = {
  title: "UI/Dialog",
  parameters: { docs: { story: { inline: false, height: "24rem" } } },
  args: {
    title: "Rename trip",
    description: "Choose the name your companions see.",
  },
  render: ({ title, description, children }) => (
    <Dialog handle={renameDialog.handle}>
      <renameDialog.Trigger render={<Button variant="ghost" />}>Open dialog</renameDialog.Trigger>
      <DialogContent className="max-w-md">
        <DialogHeader title={title} description={description}>
          {children}
        </DialogHeader>
        <p className="px-5 pb-5 text-sm text-muted-foreground">{description}</p>
      </DialogContent>
    </Dialog>
  ),
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

async function openDialog(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Open dialog" }));
  return screen.findByRole("dialog");
}

export const Open: Story = {
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await expect(dialog).toHaveAccessibleName("Rename trip");
    await expect(dialog).toHaveAccessibleDescription("Choose the name your companions see.");
  },
};

export const ClosesWithButton: Story = {
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await userEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await expect(within(canvasElement).getByRole("button", { name: "Open dialog" })).toHaveFocus();
  },
};

export const ReplacedTitle: Story = {
  args: { children: <input aria-label="Trip name" defaultValue="Rome" /> },
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await expect(dialog).toHaveAccessibleName("Rename trip");
  },
};
