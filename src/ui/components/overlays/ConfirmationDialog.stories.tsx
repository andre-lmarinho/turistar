import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";

import { Button } from "@/ui/components/button";
import { ConfirmationDialog } from "./ConfirmationDialog";

const meta = {
  title: "UI/ConfirmationDialog",
  component: ConfirmationDialog,
  parameters: { docs: { story: { inline: false, height: "22rem" } } },
  args: {
    trigger: <Button variant="ghost">Delete planner</Button>,
    title: "Delete planner",
    description: "This will permanently delete this planner and all of its data.",
    confirmLabel: "Delete",
    onConfirm: () => {},
  },
  argTypes: { trigger: { control: false } },
} satisfies Meta<typeof ConfirmationDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

async function openDialog(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Delete planner" }));
  return within(await screen.findByRole("alertdialog"));
}

export const Open: Story = {
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await waitFor(() => expect(dialog.getByRole("button", { name: "Cancel" })).toHaveFocus());
  },
};

export const Pending: Story = {
  args: { onConfirm: () => new Promise(() => {}) },
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
  },
};

export const Failed: Story = {
  args: { onConfirm: () => Promise.reject(new Error("Storybook simulated failure.")) },
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement);
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
    await expect(dialog.findByRole("alert")).resolves.toHaveTextContent("Something went wrong. Try again.");
  },
};
