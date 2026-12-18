import type { Meta, StoryObj } from "@storybook/nextjs-vite";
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
  args: { finalizeProfile: async () => "ana-silva" },
  argTypes: { finalizeProfile: { table: { disable: true } } },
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

export const Choice: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { name: "Start your planning" })).toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Explore the demo — no account needed" })).toBeEnabled();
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
    await userEvent.type(canvas.getByLabelText("Username"), "ana-silva");
    await userEvent.tab();
    await expect(canvas.findByText("Username already taken.")).resolves.toBeInTheDocument();
  },
};
