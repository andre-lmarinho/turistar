import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import type { UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";
import { HighlightedTrip } from "./HighlightedTrip";

const plan: UserPlannerSummary = {
  id: "lisbon-escape",
  title: "Lisbon escape",
  destination: "Lisbon",
  startDate: "2026-09-05",
  endDate: "2026-09-09",
  updatedAt: null,
  coverImage: null,
};

const meta = {
  title: "App/User/HighlightedTrip",
  component: HighlightedTrip,
  tags: ["autodocs"],
  args: {
    plans: [plan],
    today: new Date(2026, 8, 1),
  },
  // Resolve the async server component before rendering.
  loaders: [async ({ args }) => ({ element: await HighlightedTrip(args) })],
  render: (_, { loaded }) => loaded.element,
} satisfies Meta<typeof HighlightedTrip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const NoTrips: Story = {
  args: {
    plans: [],
  },
};

export const PastTripsOnly: Story = {
  args: {
    today: new Date(2026, 8, 10),
  },
};

export const Upcoming: Story = {};

export const InProgress: Story = {
  args: {
    today: new Date(2026, 8, 6),
  },
};

export const InProgressLongTrip: Story = {
  args: {
    plans: [
      {
        ...plan,
        title: "Portugal road trip",
        destination: "Portugal",
        startDate: "2026-09-01",
        endDate: "2026-09-20",
      },
    ],
    today: new Date(2026, 8, 12),
  },
};

export const MissingEndDate: Story = {
  args: {
    plans: [
      {
        ...plan,
        destination: null,
        endDate: null,
      },
    ],
  },
};
