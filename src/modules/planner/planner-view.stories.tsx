import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, spyOn, userEvent, within } from "storybook/test";

import type { PlannerExperience } from "@/features/plan/types";
import { supabase } from "@/supabase/client";
import { PlannerView } from "./planner-view";
import { entriesByCategory } from "./views/BudgetView/stories.fixtures";
import { lisbon, lisbonDays } from "./views/stories.fixtures";

const experience: PlannerExperience = {
  planId: "storybook-lisbon",
  destination: "Lisbon",
  title: "Lisbon with friends",
  description: null,
  coordinates: lisbon,
  viewerUserId: "owner",
  isDemo: false,
  isOwner: true,
  canManageMembers: true,
  initialDays: lisbonDays,
  initialEntries: entriesByCategory,
};

const meta = {
  title: "App/Planner/PlannerView",
  component: PlannerView,
  parameters: {
    layout: "fullscreen",
    docs: { story: { inline: false, height: "48rem" } },
    trpc: {
      "viewer.events.snapshot": () => ({ version: 1, days: lisbonDays }),
      "viewer.events.list": () => [],
      "viewer.budget.entries": () => entriesByCategory,
    },
  },
  args: { experience },
  beforeEach: () => {
    // Stands in for the Realtime channel that delivers other people's edits.
    const channel = {
      on: () => channel,
      subscribe: (onStatus?: (status: string) => void) => {
        onStatus?.("SUBSCRIBED");
        return channel;
      },
      unsubscribe: async () => "ok" as const,
    };
    const channelSpy = spyOn(supabase, "channel").mockReturnValue(
      channel as unknown as ReturnType<typeof supabase.channel>
    );
    return () => channelSpy.mockRestore();
  },
  render: (args) => (
    <div className="h-dvh">
      <PlannerView {...args} />
    </div>
  ),
} satisfies Meta<typeof PlannerView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Itinerary: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.findByText("São Jorge Castle")).resolves.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Itinerary" })).toHaveAttribute("aria-pressed", "true");
  },
};

export const Budget: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Budget" }));
    await expect(canvas.findByRole("heading", { name: "Categories" })).resolves.toBeInTheDocument();
  },
};

/** A member can edit the trip, but cannot manage members or delete it. */
export const SharedWithMember: Story = {
  args: { experience: { ...experience, isOwner: false, canManageMembers: false, viewerUserId: "member" } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).findByText("São Jorge Castle")).resolves.toBeInTheDocument();
  },
};
