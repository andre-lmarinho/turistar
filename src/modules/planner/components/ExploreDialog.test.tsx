import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { mockTRPC } from "@tests/utils/trpc";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { type Activity, type DayPlan, IDEAS_ID } from "@/features/activity/types";
import type { Highlights } from "@/features/search/types";
import { useStoryDays } from "@/modules/planner/stories.fixtures";
import { toast } from "@/ui/components/overlays";
import { activityDialogHandle } from "./ActivityDialog/ActivityDialog";
import { ExploreDialog, ExploreDialogTrigger } from "./ExploreDialog";

const at = (latitude: number) => ({ latitude, longitude: 12.4 });
const highlights: Highlights = {
  see: [
    { name: "Colosseum", ...at(41.89), imageUrl: "https://commons.wikimedia.org/colosseum.jpg" },
    { name: "Pantheon", ...at(41.9) },
  ],
  do: [],
  eat: [{ name: "Sora Lella", ...at(41.88) }],
};
const emptyDays: DayPlan[] = [
  { id: "2024-01-01", activities: [] },
  { id: "2024-01-02", activities: [] },
];

const answer = {
  highlights: () => Response.json(highlights),
  details: () => Response.json({ address: "Rome" }),
};
const onActivityDay = vi.fn();
const activities = vi.fn<(days: Activity[][]) => void>();
const added = () => activities.mock.lastCall?.[0] ?? [];

function Trip({ days: initialDays, canSave }: { days: DayPlan[]; canSave: boolean }) {
  const { days, ideas, createActivity, deleteActivity } = useStoryDays(initialDays);
  activities(days.map((day) => day.activities));
  return (
    <>
      <ExploreDialogTrigger payload={{ dayId: days[0].id }}>Open</ExploreDialogTrigger>
      <ExploreDialog
        days={days}
        ideas={ideas}
        destination="Rome"
        destCoords={{ latitude: 41.9, longitude: 12.5 }}
        deleteActivity={deleteActivity}
        onActivityDay={onActivityDay}
        createActivity={(dayId, activity) => {
          if (canSave) createActivity(dayId, activity);
          return canSave;
        }}
      />
    </>
  );
}

function open({ days = emptyDays, canSave = true } = {}) {
  render(<Trip days={days} canSave={canSave} />);
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
}
const button = (name: string) => screen.findByRole("button", { name });

beforeEach(() => {
  mockTRPC({});
  vi.clearAllMocks();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => (url.includes("highlights") ? answer.highlights() : answer.details()))
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("adds a place to the day with one tap, and takes it out with another", async () => {
  open();
  fireEvent.click(await button("Add Colosseum"));

  const undo = await button("Remove Colosseum from Day 1");
  expect(added()).toMatchObject([[{ title: "Colosseum", address: "Rome", ...at(41.89) }], []]);
  expect(onActivityDay).toHaveBeenCalledWith("2024-01-01");

  fireEvent.click(undo);
  await button("Add Colosseum");
  expect(added()).toEqual([[], []]);
});

it("saves a place in the ideas", async () => {
  open();
  fireEvent.click(await screen.findByRole("combobox", { name: "Add to" }));
  fireEvent.keyDown(await screen.findByRole("option", { name: "Ideas" }), { key: "Enter" });
  fireEvent.click(await button("Add Colosseum"));
  await expect(button("Remove Colosseum from Ideas")).resolves.toBeInTheDocument();
  expect(onActivityDay).toHaveBeenCalledWith(IDEAS_ID);
  expect(added()).toEqual([[], []]);
});

it("does not remove a place that was in the trip before, because it may have notes or a cost", async () => {
  open();
  fireEvent.click(await button("Add Colosseum"));
  await button("Remove Colosseum from Day 1");
  fireEvent.click(await button("Close"));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

  fireEvent.click(await button("Open"));
  const row = (await screen.findByRole("link", { name: /^Colosseum/ })).closest("li") as HTMLElement;
  expect(row).toHaveTextContent("Day 1");
  expect(within(row).queryByRole("button")).not.toBeInTheDocument();
});

it("shows only the groups that have places, and what others say about each one", async () => {
  open();
  fireEvent.click(await button("Eat"));

  const link = screen.getByRole("link", { name: "Sora Lella: see it on Google Maps" });
  expect(new URL(link.getAttribute("href") ?? "").searchParams.get("query")).toBe("Sora Lella, Rome");
  expect(screen.queryByRole("button", { name: "Do" })).not.toBeInTheDocument();
});

it("reports a place that was not saved", async () => {
  const showError = vi.spyOn(toast, "error").mockReturnValue("");
  open({ canSave: false });
  fireEvent.click(await button("Add Pantheon"));
  await waitFor(() => expect(showError).toHaveBeenCalledOnce());
  await expect(button("Add Pantheon")).resolves.toBeEnabled();
});

it("tries again after a failure", async () => {
  const load = vi.spyOn(answer, "highlights").mockReturnValueOnce(new Response(null, { status: 500 }));
  open();
  fireEvent.click(await button("Retry"));
  await expect(button("Add Colosseum")).resolves.toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(2);
});

it("leads to the search when there is nothing to suggest", async () => {
  vi.spyOn(answer, "highlights").mockReturnValue(Response.json({ see: [], do: [], eat: [] }));
  const openSearch = vi.spyOn(activityDialogHandle, "openWithPayload").mockImplementation(() => undefined);
  open();
  await screen.findByText(/No suggestions here yet/);
  fireEvent.click(await button("Search for another place"));
  expect(openSearch).toHaveBeenCalledWith({ dayId: "2024-01-01" });
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});
