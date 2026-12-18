import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { Avatar } from "./Avatar";
import { Logo } from "./Logo";
import { Spinner } from "./Spinner";

const meta = {
  title: "UI/Display",
  component: Avatar,
  args: { displayName: "Ana Silva" },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AvatarInitial: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("A")).toBeInTheDocument();
  },
};

/** Without a name, the avatar falls back to the first letter of Turistar. */
export const AvatarWithoutName: Story = {
  args: { displayName: null },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("T")).toBeInTheDocument();
  },
};

export const BrandLogo: Story = {
  render: () => <Logo href="/" />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("link", { name: "Turistar" })).toHaveAttribute("href", "/");
  },
};

/** The spinner is hidden from screen readers. Its caller announces the loading state. */
export const LoadingSpinner: Story = {
  render: () => (
    <div className="flex items-center gap-4 text-primary">
      <Spinner />
      <Spinner className="size-8" />
    </div>
  ),
};
