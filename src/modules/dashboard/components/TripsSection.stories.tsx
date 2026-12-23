import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import type { UserPlannerSummary } from "@/features/plan/types";
import { arrangeTrips } from "@/modules/dashboard/lib/dashboardModel";
import { TripsSection } from "./TripsSection";

const plan = (destination: string, startDate: string, endDate: string): UserPlannerSummary => ({
  id: destination,
  title: `${destination} escape`,
  destination,
  startDate,
  endDate,
  coverImage: null,
});

const today = new Date(2026, 8, 6);
const highlighted = plan("Lisbon", "2026-09-05", "2026-09-09");
const nextTrips = (...plans: UserPlannerSummary[]) => arrangeTrips([highlighted, ...plans], today).next;

const meta = {
  title: "App/Dashboard/TripsSection",
  component: TripsSection,
  args: {
    id: "next-trips",
    title: "Next trips",
    trips: nextTrips(
      plan("Porto", "2026-09-06", "2026-09-10"),
      plan("Paris", "2026-09-15", "2026-09-20"),
      plan("Santiago de Compostela", "2026-10-10", "2026-10-13")
    ),
  },
} satisfies Meta<typeof TripsSection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const MultipleTrips: Story = {};

export const PreviousTrips: Story = {
  args: {
    id: "previous-trips",
    title: "Previous trips",
    trips: arrangeTrips([plan("Rome", "2026-06-10", "2026-06-13")], today).previous,
  },
};

export const ManyTrips: Story = {
  args: {
    trips: nextTrips(
      ...["London", "Barcelona", "Amsterdam", "Berlin", "Vienna", "Prague", "Athens", "Stockholm"].map(
        (destination) => plan(destination, "2026-11-10", "2026-11-13")
      )
    ),
  },
};
