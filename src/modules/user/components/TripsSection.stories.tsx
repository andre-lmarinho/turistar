import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import type { UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";
import { TripsSection } from "./TripsSection";

const plan: UserPlannerSummary = {
  id: "lisbon",
  title: "Lisbon escape",
  destination: "Lisbon",
  startDate: "2026-09-05",
  endDate: "2026-09-09",
  updatedAt: null,
  coverImage: null,
};

const upcoming: UserPlannerSummary = {
  ...plan,
  id: "paris",
  title: "Paris escape",
  destination: "Paris",
  startDate: "2026-09-15",
  endDate: "2026-09-20",
};

const past: UserPlannerSummary = {
  ...plan,
  id: "rome",
  title: "A 4 day trip to Rome",
  destination: "Rome",
  startDate: "2026-06-10",
  endDate: "2026-06-13",
};

const meta = {
  title: "App/User/TripsSection",
  component: TripsSection,
  tags: ["autodocs"],
  args: {
    plans: [plan, upcoming, past],
    today: new Date(2026, 8, 6),
  },
  loaders: [
    async ({ args }) => ({
      element: await TripsSection(args),
    }),
  ],
  render: (_, { loaded }) => loaded.element,
} satisfies Meta<typeof TripsSection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const SingleTrip: Story = {
  args: {
    plans: [plan],
  },
};

export const MultipleTrips: Story = {};

export const PastTripsOnly: Story = {
  args: {
    today: new Date(2026, 11, 1),
  },
};

export const LongDestinationName: Story = {
  args: {
    plans: [
      {
        ...plan,
        destination: "San Cristóbal de las Casas",
      },
      {
        ...upcoming,
        destination: "Santiago de Compostela",
      },
      past,
    ],
  },
};

export const ManyTrips: Story = {
  args: {
    plans: [
      plan,
      upcoming,
      past,
      ...[
        "London",
        "Barcelona",
        "Amsterdam",
        "Berlin",
        "Vienna",
        "Prague",
        "Athens",
        "Copenhagen",
        "Stockholm",
      ].map((destination, index) => ({
        ...past,
        id: `trip-${index}`,
        title: destination,
        destination,
      })),
    ],
  },
};
