import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import type { UserDestination } from "@/features/plan/types";

import { CreateTripDialog } from "@/modules/dashboard/components/CreateTripDialog";
import { TravelMap } from "./TravelMap";

const destination: UserDestination = {
  planId: "salvador",
  planTitle: "Salvador",
  country: "BR",
  activityCount: 12,
};

const destinations: UserDestination[] = [
  destination,
  {
    ...destination,
    planId: "lisbon",
    planTitle: "Lisbon",
    country: "PT",
    activityCount: 8,
  },
  {
    ...destination,
    planId: "rome",
    planTitle: "Rome",
    country: "IT",
    activityCount: 16,
  },
  {
    ...destination,
    planId: "tokyo",
    planTitle: "Tokyo",
    country: "JP",
    activityCount: 24,
  },
  {
    ...destination,
    planId: "toronto",
    planTitle: "Toronto",
    country: "CA",
    activityCount: 10,
  },
];

const meta = {
  title: "App/Dashboard/TravelMap",
  component: TravelMap,
  parameters: { docs: { story: { inline: false, height: "52rem" } } },
  args: {
    destinations,
  },
  decorators: [
    (Story) => (
      <div className="mx-auto w-full max-w-7xl">
        <Story />
        <CreateTripDialog />
      </div>
    ),
  ],
} satisfies Meta<typeof TravelMap>;

export default meta;

type Story = StoryObj<typeof meta>;

export const NoTrips: Story = {
  args: {
    destinations: [],
  },
};

export const SingleCountry: Story = {
  args: {
    destinations: [destination],
  },
};

export const MultipleCountries: Story = {};

export const MultipleTripsInCountry: Story = {
  args: {
    destinations: [
      ...destinations,
      ...[
        "Rio de Janeiro",
        "São Paulo",
        "Brasília",
        "Florianópolis",
        "Recife",
        "Fortaleza",
        "Manaus",
        "Curitiba",
      ].map((name, index) => ({
        ...destination,
        planId: `brazil-${index}`,
        planTitle: name,
        activityCount: index + 1,
      })),
    ],
  },
};
