import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { AmountDisplay } from "./AmountDisplay";

const meta = {
  title: "App/Planner/Budget/AmountDisplay",
  component: AmountDisplay,
  args: { label: "Amount" },
} satisfies Meta<typeof AmountDisplay>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Compact: Story = {
  args: { value: 12.5, variant: "compact" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("img", { name: "Amount: $12.50" })).toBeInTheDocument();
  },
};

export const CompactZero: Story = {
  args: { value: 0, variant: "compact" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("img", { name: "Amount: $0.00" })).toBeInTheDocument();
  },
};

export const HeroLarge: Story = {
  args: { value: 12345.67, variant: "hero" },
  play: async ({ canvasElement }) => {
    const amount = within(canvasElement).getByRole("img", { name: "Amount: $12,345.67" });
    await expect(amount).toHaveClass("tabular-nums");
  },
};

export const HeroZero: Story = {
  args: { value: 0, variant: "hero" },
};
