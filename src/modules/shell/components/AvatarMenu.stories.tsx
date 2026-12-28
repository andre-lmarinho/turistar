import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent, within } from "storybook/test";

import { Logo } from "@/ui/components/display";
import { AvatarMenu } from "./AvatarMenu";

const meta = {
  title: "App/Shell/AvatarMenu",
  component: AvatarMenu,
  parameters: { layout: "fullscreen", docs: { story: { inline: false, height: "36rem" } } },
  args: { displayName: "Ana Silva", photoUrl: null, slug: "ana-silva", email: "ana@example.test" },
  render: (args) => (
    <header className="border-b bg-background">
      <nav className="flex min-h-16 items-center justify-between gap-4 px-4 md:px-6">
        <Logo href={`/u/${args.slug}`} />
        <AvatarMenu {...args} />
      </nav>
    </header>
  ),
} satisfies Meta<typeof AvatarMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

async function openMenu(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Account menu" }));
  return within(await screen.findByRole("dialog", { name: "Account menu" }));
}

export const Open: Story = {
  play: async ({ canvasElement }) => {
    const menu = await openMenu(canvasElement);
    await expect(menu.getByText("Ana Silva")).toBeInTheDocument();
    await expect(menu.getByRole("button", { name: "Settings" })).toBeEnabled();
    await expect(menu.getByRole("button", { name: "Log out" })).toBeEnabled();
  },
};

export const WithoutName: Story = {
  args: { displayName: null },
  play: async ({ canvasElement }) => {
    const menu = await openMenu(canvasElement);
    await expect(menu.getByText("Traveler")).toBeInTheDocument();
  },
};

export const OpensSettings: Story = {
  play: async ({ canvasElement }) => {
    const menu = await openMenu(canvasElement);
    await userEvent.click(menu.getByRole("button", { name: "Settings" }));
    await expect(screen.findByRole("dialog", { name: "Account settings" })).resolves.toBeInTheDocument();
  },
};
