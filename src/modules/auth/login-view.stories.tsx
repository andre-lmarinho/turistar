import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fireEvent } from "@testing-library/react";
import { expect, spyOn, userEvent, within } from "storybook/test";

import { LoginView } from "./login-view";

const meta = {
  title: "App/Auth/LoginView",
  component: LoginView,
  parameters: { layout: "fullscreen", docs: { story: { inline: false, height: "44rem" } } },
  args: { resolveProfile: async () => "ana-silva" },
  argTypes: { resolveProfile: { table: { disable: true } } },
} satisfies Meta<typeof LoginView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Welcome back")).toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/");
  },
};

/** A link to a shared trip sends the visitor here first. Every way out keeps the trip as the next page. */
export const FromSharedTrip: Story = {
  args: { nextPath: "/plans/rome" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("link", { name: "Create account" })).toHaveAttribute(
      "href",
      "/?next=%2Fplans%2Frome"
    );
    await expect(canvas.getByRole("link", { name: "Forgot?" })).toHaveAttribute(
      "href",
      "/forgot-password?next=%2Fplans%2Frome"
    );
  },
};

export const MissingFields: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Sign in" }));
    await expect(canvas.findByText("Email is required.")).resolves.toBeInTheDocument();
    await expect(canvas.getByText("Password is required.")).toBeInTheDocument();
  },
};

/** Supabase Auth rejects the password. */
export const WrongPassword: Story = {
  beforeEach: () => {
    const realFetch = window.fetch;
    const fetchSpy = spyOn(window, "fetch").mockImplementation(async (input, init) =>
      String(input).includes("/auth/v1/")
        ? Response.json(
            { error: "invalid_grant", error_description: "Invalid login credentials" },
            { status: 400 }
          )
        : realFetch(input, init)
    );
    return () => fetchSpy.mockRestore();
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // In the Storybook UI, react-hook-form does not see text typed with userEvent.type. It does see a change event.
    fireEvent.change(canvas.getByLabelText("Email"), { target: { value: "ana@example.test" } });
    fireEvent.change(canvas.getByLabelText("Password"), { target: { value: "wrong-password" } });
    await userEvent.click(canvas.getByRole("button", { name: "Sign in" }));
    await expect(
      canvas.findByText("Unable to sign you in. Check your details and try again.")
    ).resolves.toBeInTheDocument();
  },
};
