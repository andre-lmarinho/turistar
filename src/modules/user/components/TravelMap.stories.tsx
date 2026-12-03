import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { NextIntlClientProvider } from "next-intl";

import type { UserDestination } from "@/features/plan/repositories/PlanRepository";
import messages from "@/i18n/locales/en.json";

import { CreateTripDialog } from "./CreateTripDialog";
import { TravelMap } from "./TravelMap";

import "leaflet/dist/leaflet.css";

const destination: UserDestination = {
  planId: "salvador",
  planTitle: "Salvador",
  name: "Salvador",
  country: "BR",
  startDate: "2026-09-05",
  endDate: "2026-09-09",
  lat: -12.97,
  lng: -38.5,
  activityCount: 12,
};

const destinations: UserDestination[] = [
  destination,
  {
    ...destination,
    planId: "lisbon",
    planTitle: "Lisbon",
    name: "Lisbon",
    country: "PT",
    lat: 38.72,
    lng: -9.14,
    activityCount: 8,
  },
  {
    ...destination,
    planId: "rome",
    planTitle: "Rome",
    name: "Rome",
    country: "IT",
    lat: 41.9,
    lng: 12.5,
    activityCount: 16,
  },
  {
    ...destination,
    planId: "tokyo",
    planTitle: "Tokyo",
    name: "Tokyo",
    country: "JP",
    lat: 35.68,
    lng: 139.69,
    activityCount: 24,
  },
  {
    ...destination,
    planId: "toronto",
    planTitle: "Toronto",
    name: "Toronto",
    country: "CA",
    lat: 43.65,
    lng: -79.38,
    activityCount: 10,
  },
];

const meta = {
  title: "App/User/TravelMap",
  component: TravelMap,
  tags: ["autodocs"],
  args: {
    destinations,
  },
  decorators: [
    (Story) => (
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <div className="mx-auto w-full max-w-7xl">
          <Story />
          <CreateTripDialog />
        </div>
      </NextIntlClientProvider>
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
        name,
        lat: null,
        lng: null,
        activityCount: index + 1,
      })),
    ],
  },
};
