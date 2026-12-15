import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { NextIntlClientProvider } from "next-intl";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import messages from "@/i18n/locales/en.json";
import { Button } from "@/ui/components/button";
import { AccountSettingsDialog } from "./AccountSettingsDialog";

function SettingsExample({ displayName, slug }: { displayName: string; slug: string }) {
  const [open, setOpen] = useState(true);
  return (
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      <Button onClick={() => setOpen(true)}>Account settings</Button>
      <AccountSettingsDialog
        open={open}
        onOpenChange={setOpen}
        displayName={displayName}
        slug={slug}
        email="ana@example.test"
      />
    </NextIntlClientProvider>
  );
}

const meta = {
  title: "App/Layout/AccountSettingsDialog",
  component: SettingsExample,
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
