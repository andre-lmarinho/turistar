import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Suspense } from "react";
import { expect, within } from "storybook/test";

import { Footer } from "./Footer";

const meta = {
  title: "App/Marketing/Footer",
  component: Footer,
  parameters: { layout: "fullscreen" },
  render: () => (
    <Suspense>
      <Footer />
    </Suspense>
  ),
} satisfies Meta<typeof Footer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const resources = within(await within(canvasElement).findByRole("navigation", { name: "Resources" }));
    await expect(resources.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
    await expect(resources.getByRole("link", { name: "Terms of use" })).toHaveAttribute("href", "/terms");
  },
};
