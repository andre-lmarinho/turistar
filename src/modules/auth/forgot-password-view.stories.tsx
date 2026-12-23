import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fireEvent } from "@testing-library/react";
import { expect, spyOn, userEvent, within } from "storybook/test";

import { ForgotPasswordView } from "./forgot-password-view";

type StoryArgs = { response: () => Response };

const meta = {
  title: "App/Auth/ForgotPasswordView",
  parameters: { layout: "fullscreen", docs: { story: { inline: false, height: "36rem" } } },
  args: { response: () => Response.json({}) },
  argTypes: { response: { table: { disable: true } } },
  beforeEach: ({ args }) => {
    const realFetch = window.fetch;
    const fetchSpy = spyOn(window, "fetch").mockImplementation(async (input, init) =>
      String(input).includes("/auth/v1/") ? args.response() : realFetch(input, init)
    );
    return () => fetchSpy.mockRestore();
  },
  render: () => <ForgotPasswordView nextPath={null} />,
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

async function requestLink(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  // In the Storybook UI, react-hook-form does not see text typed with userEvent.type. It does see a change event.
  fireEvent.change(canvas.getByLabelText("Email"), { target: { value: "ana@example.test" } });
  await userEvent.click(canvas.getByRole("button", { name: "Send link" }));
  return canvas;
}

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("Forgot your password?")).toBeInTheDocument();
  },
};

export const LinkSent: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await requestLink(canvasElement);
    await expect(canvas.findByText("Check your email for a reset link.")).resolves.toBeInTheDocument();
  },
};

export const SendFailed: Story = {
  args: { response: () => Response.json({ msg: "Storybook simulated failure." }, { status: 500 }) },
  play: async ({ canvasElement }) => {
    const canvas = await requestLink(canvasElement);
    await expect(canvas.findByText("Unable to send a reset link. Try again.")).resolves.toBeInTheDocument();
  },
};
