import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fireEvent } from "@testing-library/react";
import { expect, userEvent, within } from "storybook/test";

import { SignupForm } from "./SignupForm";
import { SignupShowcase } from "./SignupShowcase/SignupShowcase";

const meta = {
  title: "App/Auth/SignupForm",
  component: SignupForm,
  parameters: {
    layout: "fullscreen",
    docs: { story: { inline: false, height: "48rem" } },
    trpc: { "public.profile.availability": () => ({ available: true }) },
  },
  args: { nextPath: null, isOfficialInstance: true },
  render: (args) => (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
      <SignupForm {...args} />
      <SignupShowcase />
    </main>
  ),
} satisfies Meta<typeof SignupForm>;

export default meta;
type Story = StoryObj<typeof meta>;

async function openForm(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await userEvent.click(canvas.getByRole("button", { name: "Create account" }));
  return canvas;
}

export const SelfHosted: Story = { args: { isOfficialInstance: false } };

export const Choice: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { name: "Start your planning" })).toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: "Explore the demo — no account needed" })).toHaveAttribute(
      "href",
      "/demo"
    );
  },
};

export const Form: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await openForm(canvasElement);
    await expect(canvas.getByLabelText("Username")).toHaveFocus();
    await expect(canvas.getByRole("button", { name: "Back" })).toBeInTheDocument();
  },
};

export const UsernameTaken: Story = {
  parameters: { trpc: { "public.profile.availability": () => ({ available: false }) } },
  play: async ({ canvasElement }) => {
    const canvas = await openForm(canvasElement);
    // In the Storybook UI, react-hook-form does not see text typed with userEvent.type. It does see a change event.
    const username = canvas.getByLabelText("Username");
    fireEvent.change(username, { target: { value: "ana-silva" } });
    fireEvent.blur(username);
    await expect(canvas.findByText("Username already taken.")).resolves.toBeInTheDocument();
  },
};
