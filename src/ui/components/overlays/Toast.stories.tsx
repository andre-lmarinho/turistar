import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, within } from "storybook/test";

import { Button } from "@/ui/components/button";
import { Dialog, DialogContent, DialogHeader } from "./Dialog";
import { toast } from "./Toast";

function ToastExample({ message }: { message: string }) {
  return <Button onClick={() => toast.error(message)}>Show message</Button>;
}

/** A message stays for 6 seconds. Use the button to show it again. */
const meta = {
  title: "UI/Toast",
  component: ToastExample,
  parameters: { docs: { story: { inline: false, height: "16rem" } } },
  args: { message: "Could not save the expense. Please try again." },
  render: (args) => (
    <div className="flex justify-center pt-36">
      <ToastExample {...args} />
    </div>
  ),
  play: async ({ args }) => {
    await userEvent.click(await screen.findByRole("button", { name: "Show message" }));
    await expect(screen.findByText(args.message)).resolves.toBeInTheDocument();
  },
} satisfies Meta<typeof ToastExample>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ErrorMessage: Story = {};

export const LongMessage: Story = {
  args: {
    message:
      "We could not save the changes to your trip because the connection was lost. Check your connection and try again.",
  },
};

export const OverDialog: Story = {
  render: (args) => (
    <Dialog defaultOpen>
      <DialogContent className="p-6">
        <DialogHeader title="Add expense" description="A form that stays open behind the message." />
        <ToastExample {...args} />
      </DialogContent>
    </Dialog>
  ),
  play: async ({ args }) => {
    const dialog = await screen.findByRole("dialog", { name: "Add expense" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Show message" }));
    const message = await screen.findByText(args.message);
    await userEvent.click(within(message.parentElement as HTMLElement).getByLabelText("Close"));
    await expect(dialog).toBeInTheDocument();
  },
};
