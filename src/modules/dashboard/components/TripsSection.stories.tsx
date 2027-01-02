import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import type { UserPlannerSummary } from "@/features/plan/types";
import { arrangeTrips } from "@/modules/dashboard/lib/dashboardModel";
import { PreviousTrips as PreviousTripsSection, TripsSection } from "./TripsSection";

const plan = (destination: string, startDate: string, endDate: string): UserPlannerSummary => ({
  id: destination,
  destination,
  startDate,
  endDate,
  coverImage: null,
});

const today = "2026-09-06";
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

/** Past trips pile up over the years. Only the latest stay in view. */
export const PreviousTrips: Story = {
  render: () => (
    <PreviousTripsSection
      trips={
        arrangeTrips(
          ["Rome", "Oslo", "Cairo", "Lima", "Kyoto", "Hanoi", "Dublin", "Bogotá"].map((destination, index) =>
            plan(destination, `${2025 - index}-06-10`, `${2025 - index}-06-13`)
          ),
          today
        ).previous
      }
    />
  ),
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
