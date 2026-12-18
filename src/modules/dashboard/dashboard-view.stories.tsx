import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { addDays, format } from "date-fns";
import { Suspense } from "react";
import { expect, within } from "storybook/test";

import type { UserDestination, UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";
import { DashboardView } from "./dashboard-view";

/** The dashboard compares trips with the real date, so the dates move with it. */
const day = (offset: number) => format(addDays(new Date(), offset), "yyyy-MM-dd");

function trip(destination: string, start: number, end: number): UserPlannerSummary {
  return {
    id: destination.toLowerCase(),
    title: `${destination} trip`,
    destination,
    startDate: day(start),
    endDate: day(end),
    updatedAt: null,
    coverImage: null,
  };
}

const plans = [trip("Lisbon", 12, 16), trip("Rome", 40, 45), trip("Tokyo", -60, -50)];

function destination(name: string, country: string, lat: number, lng: number): UserDestination {
  const plan = plans.find((item) => item.destination === name) ?? plans[0];
  return {
    planId: plan.id,
    planTitle: plan.title,
    name,
    country,
    startDate: plan.startDate,
    endDate: plan.endDate,
    lat,
    lng,
    activityCount: 8,
  };
}

const meta = {
  title: "App/Dashboard/DashboardView",
  component: DashboardView,
  parameters: { layout: "fullscreen", docs: { story: { inline: false, height: "52rem" } } },
  args: {
    plans,
    destinations: [
      destination("Lisbon", "PT", 38.72, -9.14),
      destination("Rome", "IT", 41.9, 12.5),
      destination("Tokyo", "JP", 35.68, 139.69),
    ],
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

export const PastTripsOnly: Story = {
  args: { plans: plans.slice(2), destinations: [destination("Tokyo", "JP", 35.68, 139.69)] },
};

export const NoTrips: Story = {
  args: { plans: [], destinations: [] },
};

export const DemoAccount: Story = {
  args: { isDemo: true },
  play: async () => {
    await expect(within(document.body).findByRole("dialog")).resolves.toBeInTheDocument();
  },
};
