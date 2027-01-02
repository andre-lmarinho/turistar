import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { addDays } from "date-fns";
import { Suspense } from "react";
import { expect, screen, userEvent, within } from "storybook/test";

import { toDayId } from "@/features/activity/lib/dayOperations";
import type { UserDestination, UserPlannerSummary } from "@/features/plan/types";
import { DashboardView } from "./dashboard-view";

/** The dashboard compares trips with the real date, so the dates move with it. */
const day = (offset: number) => toDayId(addDays(new Date(), offset));

function trip(destination: string, start: number, end: number): UserPlannerSummary {
  return {
    id: destination.toLowerCase(),
    destination,
    startDate: day(start),
    endDate: day(end),
    coverImage: null,
  };
}

const plans = [trip("Lisbon", 12, 16), trip("Rome", 40, 45), trip("Tokyo", -60, -50)];

const visited = (country: string, plan: UserPlannerSummary): UserDestination => ({
  planId: plan.id,
  planTitle: `${plan.destination} trip`,
  country,
  activityCount: 8,
});

const meta = {
  title: "App/Dashboard/DashboardView",
  component: DashboardView,
  parameters: { layout: "fullscreen", docs: { story: { inline: false, height: "52rem" } } },
  args: {
    today: day(0),
    plans,
    destinations: [visited("PT", plans[0]), visited("IT", plans[1]), visited("JP", plans[2])],
  },
  render: (args) => (
    <Suspense>
      <DashboardView {...args} />
    </Suspense>
  ),
} satisfies Meta<typeof DashboardView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const UpcomingTrips: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.findByRole("heading", { name: "Lisbon" })).resolves.toBeVisible();
    await expect(canvas.getByRole("heading", { name: "Rome" })).toBeVisible();
  },
};

export const CurrentTrip: Story = {
  args: { plans: [trip("Lisbon", -2, 3), ...plans.slice(1)] },
};

/** What a frequent traveler sees: one trip ahead and years of past trips. */
export const YearsOfTrips: Story = {
  args: {
    plans: [
      trip("Lisbon", -2, 3),
      trip("Rome", 40, 45),
      ...[
        "Tokyo",
        "Paris",
        "Cairo",
        "Lima",
        "Oslo",
        "Hanoi",
        "Dublin",
        "Bogotá",
        "Athens",
        "Seoul",
        "Quito",
        "Vienna",
      ].map((destination, index) => trip(destination, -60 - index * 150, -52 - index * 150)),
    ],
  },
};

export const SettingsFromCard: Story = {
  parameters: {
    trpc: {
      "viewer.plan.settings": () => ({
        planId: "rome",
        title: "Rome with friends",
        destination: "Rome",
        description: null,
        currency: "EUR",
        isOwner: true,
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole("button", { name: "Trip settings: Rome" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Trip settings" }));
    await expect(dialog.getByLabelText("Trip name")).toHaveValue("Rome with friends");
  },
};

export const PastTripsOnly: Story = {
  args: { plans: plans.slice(2), destinations: [visited("JP", plans[2])] },
};

export const NoTrips: Story = {
  args: { plans: [], destinations: [] },
};
