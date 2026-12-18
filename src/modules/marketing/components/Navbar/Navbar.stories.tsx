import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { Session } from "@supabase/supabase-js";
import { expect, spyOn, within } from "storybook/test";

import { supabase } from "@/supabase/client";
import { Navbar } from "./Navbar";

type SessionState = "signed-out" | "signed-in" | "loading";
type StoryArgs = { session: SessionState };

const signedIn = { user: { id: "ana" } } as Session;

const meta = {
  title: "App/Marketing/Navbar",
  parameters: {
    layout: "fullscreen",
    docs: { story: { inline: false, height: "6rem" } },
    trpc: { "viewer.profile.get": () => ({ slug: "ana-silva", displayName: "Ana Silva" }) },
  },
  args: { session: "signed-out" },
  argTypes: { session: { control: "inline-radio", options: ["signed-out", "signed-in", "loading"] } },
  beforeEach: ({ args }) => {
    const getSession = spyOn(supabase.auth, "getSession").mockImplementation(() =>
      args.session === "loading"
        ? new Promise(() => {})
        : Promise.resolve({
            data: { session: args.session === "signed-in" ? signedIn : null },
            error: null,
          } as Awaited<ReturnType<typeof supabase.auth.getSession>>)
    );
    // The real listener reports the stored session, which would replace the one above.
    const onAuthStateChange = spyOn(supabase.auth, "onAuthStateChange").mockReturnValue({
      data: { subscription: { id: "storybook", callback: () => {}, unsubscribe: () => {} } },
    });
    return () => {
      getSession.mockRestore();
      onAuthStateChange.mockRestore();
    };
  },
  render: () => <Navbar />,
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SignedOut: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.findByRole("link", { name: "Log in" })).resolves.toHaveAttribute("href", "/login");
    await expect(canvas.getByRole("link", { name: "Get started" })).toHaveAttribute("href", "/");
  },
};

export const SignedIn: Story = {
  args: { session: "signed-in" },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).findByRole("link", { name: "Go to Planner" })
    ).resolves.toHaveAttribute("href", "/u/ana-silva");
  },
};

export const Loading: Story = {
  args: { session: "loading" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("status")).toHaveTextContent("Loading…");
  },
};
