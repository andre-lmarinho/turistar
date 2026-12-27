import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import messages from "@/i18n/locales/en.json";

import { InviteView } from "./invite-view";

const meta = {
  title: "App/Planner/InviteView",
  component: InviteView,
  parameters: { layout: "fullscreen", docs: { story: { inline: false, height: "44rem" } } },
  decorators: [
    (Story) => (
      <div className="flex h-dvh flex-col">
        <Story />
      </div>
    ),
  ],
  args: {
    token: "storybook",
    account: "none",
    invite: {
      joinedPlanId: null,
      title: "Rome with friends",
      destination: "Rome",
      startDate: "2026-10-01",
      endDate: "2026-10-02",
      coordinates: { latitude: 41.9, longitude: 12.5 },
      coverImage: null,
      inviterName: "Sam Rivera",
      days: [
        {
          id: "2026-10-01",
          label: "Thu, 01 Oct",
          activities: [
            { id: "a-1", title: "Colosseum", startTime: "09:00", latitude: 41.8902, longitude: 12.4922 },
            { id: "a-2", title: "Dinner in Trastevere", startTime: "20:00" },
          ],
        },
        { id: "2026-10-02", label: "Fri, 02 Oct", activities: [] },
      ],
    },
  },
} satisfies Meta<typeof InviteView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Visitor: Story = {
  play: async ({ canvasElement }) => {
    const page = within(canvasElement);
    await expect(page.getByRole("button", { name: messages.joinTrip })).toBeEnabled();
    await expect(page.getByText(messages.joinSignupHint)).toBeInTheDocument();
  },
};

export const EmptyItinerary: Story = {
  args: { account: "own", invite: { ...meta.args.invite, days: [], inviterName: null } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(messages.inviteEmptyItinerary)).toBeInTheDocument();
  },
};
