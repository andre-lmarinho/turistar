import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import type { UserPlannerSummary } from "@/features/plan/types";
import { arrangeTrips } from "@/modules/dashboard/lib/dashboardModel";
import { HighlightedTrip } from "./HighlightedTrip";

const plan: UserPlannerSummary = {
  id: "lisbon-escape",
  title: "Lisbon escape",
  destination: "Lisbon",
  startDate: "2026-09-05",
  endDate: "2026-09-09",
  coverImage: null,
};

const tripOn = (today: Date, changes: Partial<UserPlannerSummary> = {}) =>
  arrangeTrips([{ ...plan, ...changes }], today).highlighted;

const meta = {
  title: "App/Dashboard/HighlightedTrip",
  component: HighlightedTrip,
  args: { trip: tripOn(new Date(2026, 8, 1)) },
} satisfies Meta<typeof HighlightedTrip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const NoTrips: Story = {
  args: { trip: null },
};

export const Upcoming: Story = {};

export const InProgress: Story = {
  args: { trip: tripOn(new Date(2026, 8, 6)) },
};

export const InProgressLongTrip: Story = {
  args: {
    trip: tripOn(new Date(2026, 8, 12), {
      destination: "Portugal",
      startDate: "2026-09-01",
      endDate: "2026-09-20",
    }),
  },
};

export const MissingEndDate: Story = {
  args: { trip: tripOn(new Date(2026, 8, 1), { destination: null, endDate: null }) },
};
