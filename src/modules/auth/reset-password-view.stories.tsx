import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { ResetPasswordView } from "./reset-password-view";

const meta = {
  title: "App/Auth/ResetPasswordView",
  component: ResetPasswordView,
  parameters: { layout: "fullscreen", docs: { story: { inline: false, height: "36rem" } } },
  args: { nextPath: null },
} satisfies Meta<typeof ResetPasswordView>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Opened without the code that the emailed link carries. */
export const InvalidLink: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.findByText("Reset link is invalid or has expired.")).resolves.toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: "Request a new reset link" })).toHaveAttribute(
      "href",
      "/forgot-password"
    );
  },
};
