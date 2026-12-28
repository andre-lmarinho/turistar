import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, spyOn, userEvent, waitFor, within } from "storybook/test";

import type { Highlights } from "@/features/search/types";

import { emptyDays, lisbon, useStoryDays } from "@/modules/planner/stories.fixtures";
import { ExploreCard } from "./ExploreCard";
import { ExploreDialog } from "./ExploreDialog";

type StoryArgs = { response: () => Response };

const highlights: Highlights = {
  see: [
    { name: "Belém Tower", summary: "Fortified tower in Lisbon", latitude: 38.6916, longitude: -9.216 },
    { name: "São Jorge Castle", summary: "Hilltop castle", latitude: 38.7139, longitude: -9.1335 },
  ],
  eat: [
    { name: "Cervejaria Ramiro", kind: "restaurant", area: "Arroios", latitude: 38.72, longitude: -9.135 },
  ],
  do: [{ name: "Monsanto Forest Park", kind: "park", latitude: 38.73, longitude: -9.18 }],
};

function Story() {
  const { days, ideas, createActivity, deleteActivity } = useStoryDays(emptyDays);
  return (
    <div className="mx-auto max-w-sm">
      <ExploreCard destination="Lisbon" destCoords={lisbon} dayId={days[0].id} />
      <ExploreDialog
        days={days}
        ideas={ideas}
        destination="Lisbon"
        destCoords={lisbon}
        createActivity={(dayId, activity) => {
          createActivity(dayId, activity);
          return true;
        }}
        deleteActivity={deleteActivity}
        onActivityDay={() => {}}
      />
    </div>
  );
}

/** The card that starts an empty trip, and the places that it leads to. The answers are examples. */
const meta = {
  title: "App/Planner/ExploreDialog",
  component: Story,
  parameters: { docs: { story: { inline: false, height: "40rem" } } },
  args: { response: () => Response.json(highlights) },
  argTypes: { response: { table: { disable: true } } },
  beforeEach: ({ args }) => {
    const realFetch = window.fetch;
    const fetchSpy = spyOn(window, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith("/api/places/highlights")) return args.response();
      if (url.startsWith("/api/places/")) return Response.json({ address: "Lisbon, Portugal" });
      return realFetch(input, init);
    });
    return () => fetchSpy.mockRestore();
  },
  render: () => <Story />,
} satisfies Meta<StoryArgs>;

export default meta;
type ExploreStory = StoryObj<typeof meta>;

const openDialog = (canvasElement: HTMLElement) =>
  userEvent.click(within(canvasElement).getByRole("button", { name: "Explore" }));

/** The dialog fades in. */
const expectVisible = (find: () => HTMLElement) => waitFor(() => expect(find()).toBeVisible());

export const Added: ExploreStory = {
  play: async ({ canvasElement }) => {
    await openDialog(canvasElement);
    await userEvent.click(await screen.findByRole("button", { name: "Add Belém Tower" }));
    await expectVisible(() => screen.getByRole("button", { name: "Remove Belém Tower from Day 1" }));
  },
};

export const NoSuggestions: ExploreStory = {
  args: { response: () => Response.json({ see: [], eat: [], do: [] }) },
  play: async ({ canvasElement }) => {
    await openDialog(canvasElement);
    await expectVisible(() => screen.getByText(/No suggestions here yet/));
  },
};

export const Failed: ExploreStory = {
  args: { response: () => new Response(null, { status: 500 }) },
  play: async ({ canvasElement }) => {
    await openDialog(canvasElement);
    await expectVisible(() => screen.getByRole("button", { name: "Retry" }));
  },
};
