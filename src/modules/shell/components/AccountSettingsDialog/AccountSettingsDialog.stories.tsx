import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import { Button } from "@/ui/components/button";
import { AccountSettingsDialog } from "./AccountSettingsDialog";

function SettingsExample({ displayName, slug }: { displayName: string; slug: string }) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Account settings</Button>
      <AccountSettingsDialog
        open={open}
        onOpenChange={setOpen}
        displayName={displayName}
        photoUrl={null}
        slug={slug}
        email="ana@example.test"
      />
    </>
  );
}

const meta = {
  title: "App/Shell/AccountSettingsDialog",
  component: SettingsExample,
  parameters: { docs: { story: { inline: false, height: "36rem" } } },
  args: { displayName: "Ana Silva", slug: "ana-silva" },
} satisfies Meta<typeof SettingsExample>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Open: Story = {};
export const MissingName: Story = {
  play: async () => {
    const dialog = within(await within(document.body).findByRole("dialog"));
    await userEvent.click(dialog.getByRole("button", { name: "Edit profile" }));
    await userEvent.clear(dialog.getByLabelText("Name"));
    await userEvent.click(dialog.getByRole("button", { name: "Save changes" }));
    await expect(await dialog.findByRole("alert")).toHaveTextContent("Enter your name.");
  },
};
