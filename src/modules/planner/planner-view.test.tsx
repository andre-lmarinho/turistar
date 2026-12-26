import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { mockTRPC } from "@tests/utils/trpc";
import type { ReactNode } from "react";
import { afterEach, beforeEach, vi } from "vitest";
import { formatDay } from "@/features/activity/lib/dayOperations";
import type { Activity, DayPlan } from "@/features/activity/types";
import type { PlannerExperience } from "@/features/plan/types";
import { Toaster, toast } from "@/ui/components/overlays";
import { activityDialogHandle } from "./components/ActivityDialog";
import { PlannerView } from "./planner-view";

const { updatePlanMock, createActivityMock, discardPendingMock, documentState, actions } = vi.hoisted(() => ({
  createActivityMock: vi.fn(),
  discardPendingMock: vi.fn(),
  actions: { update: vi.fn(), remove: vi.fn(), move: vi.fn(), moveAll: vi.fn(), retry: vi.fn() },
  documentState: {
    days: [] as DayPlan[],
    ideas: [] as Activity[],
    error: null as Error | null,
    hasPendingChanges: false,
    syncedAt: 0,
  },
  updatePlanMock: vi.fn().mockResolvedValue(undefined),
}));

const experience = {
  planId: "p1",
  title: "Trip",
  destination: "Lisbon",
  description: null,
  currency: "BRL",
  coordinates: { lat: 38.7, lng: -9.1 },
  viewerUserId: "user-1",
  isDemo: false,
  isOwner: false,
  canManageMembers: false,
  initialItinerary: { days: [], ideas: [], version: 0 },
  initialEntries: [],
  loadedAt: "2026-09-10T12:00:00.000Z",
} satisfies PlannerExperience;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/modules/planner/hooks/usePlannerDocument", () => ({
  usePlannerDocument: () => ({
    ...documentState,
    discardPending: discardPendingMock,
    createActivity: createActivityMock,
    updateActivity: actions.update,
    deleteActivity: actions.remove,
    moveActivity: actions.move,
    moveActivities: actions.moveAll,
    retryPending: actions.retry,
    range: undefined,
    changeRange: vi.fn(),
  }),
}));

vi.mock("@/modules/planner/views/BudgetView/BudgetView", async () => {
  const { useMoney } = await import("./hooks/useMoney");
  return { BudgetView: () => <p>Budget in {useMoney().symbol}</p> };
});

vi.mock("@/modules/planner/views/MapView", async () => {
  const { activityDialogHandle } = await import("./components/ActivityDialog");
  return {
    MapView: () => (
      <button type="button" onClick={() => activityDialogHandle.openWithPayload({ activityId: "a" })}>
        Map marker
      </button>
    ),
  };
});

async function chooseSelectOption(trigger: HTMLElement, label: string) {
  fireEvent.click(trigger);
  fireEvent.keyDown(await screen.findByRole("option", { name: label }), { key: "Enter" });
}

beforeEach(() => {
  mockTRPC({ "viewer.plan.update": updatePlanMock });
  vi.clearAllMocks();
  createActivityMock.mockImplementation((_dayId: string, activity: Activity) =>
    Boolean(activity.title.trim())
  );
  documentState.days = [{ id: "2026-12-03", label: "Day 1", activities: [] }];
  documentState.ideas = [];
  documentState.error = null;
  documentState.hasPendingChanges = false;
});
afterEach(() => {
  vi.restoreAllMocks();
});

it("keeps the selected itinerary day across view changes when opening a marker from another day", async () => {
  documentState.days = [
    { id: "2026-12-03", label: "", activities: [{ id: "a", title: "Train" }] },
    { id: "2026-12-04", label: "", activities: [] },
  ];
  render(<PlannerView experience={experience} />);
  expect(screen.getByTestId("planner-mode-kanban")).toBeInTheDocument();
  expect(screen.getByTestId("planner-mode-map")).toBeInTheDocument();
  expect(screen.getAllByText("Train").length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole("button", { name: "Day 2, Dec 4" }));
  fireEvent.click(screen.getByTestId("planner-mode-map"));
  fireEvent.click(await screen.findByRole("button", { name: "Map marker" }));
  expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("Train");
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  fireEvent.click(screen.getByTestId("planner-mode-overview"));
  expect(screen.getByRole("button", { name: "Day 2, Dec 4" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByText("Train")).not.toBeInTheDocument();
  fireEvent.click(screen.getByTestId("planner-mode-map"));
  fireEvent.click(screen.getByTestId("planner-mode-kanban"));
  expect(screen.getAllByText("Train").length).toBeGreaterThan(0);
});

it("shows the budget and the activity costs in the currency of the trip", async () => {
  documentState.days = [{ id: "2026-12-16", label: "Day", activities: [{ id: "a", title: "Museum" }] }];
  render(<PlannerView experience={experience} />);
  expect(screen.getByText("Budget in R$")).toBeInTheDocument();
  act(() => activityDialogHandle.openWithPayload({ activityId: "a" }));
  expect(within(await screen.findByRole("dialog")).getByText("R$")).toBeInTheDocument();
});

it("opens on the current day during the trip until another day is chosen", () => {
  const today = formatDay(new Date()).id;
  documentState.days = [
    { id: "2020-01-01", label: "", activities: [{ id: "a", title: "Train" }] },
    { id: today, label: "", activities: [{ id: "b", title: "Museum" }] },
  ];
  render(<PlannerView experience={experience} />);
  expect(screen.getByRole("button", { name: /^Today,/ })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText("Museum")).toBeInTheDocument();
  expect(screen.queryByText("Train")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "All" }));
  expect(screen.getByText("Train")).toBeInTheDocument();
});

it.each(["add", "move"])("shows the new day after the dialog puts an activity there (%s)", async (action) => {
  documentState.days = [
    { id: "2020-01-01", label: "", activities: [{ id: "a", title: "Train" }] },
    { id: "2020-01-02", label: "", activities: [] },
  ];
  render(<PlannerView experience={experience} />);
  fireEvent.click(screen.getByRole("button", { name: "Day 1, Jan 1" }));
  fireEvent.click(
    action === "add" ? screen.getByTestId("add-activity") : screen.getByRole("button", { name: "Train" })
  );
  const dialog = within(screen.getByRole("dialog"));
  await chooseSelectOption(dialog.getByRole("combobox", { name: /^Change Day/ }), "Thu, Jan 02");
  if (action === "add") {
    fireEvent.change(dialog.getByRole("textbox", { name: "Title" }), { target: { value: "Museum" } });
    fireEvent.click(dialog.getByTestId("activity-submit"));
    expect(createActivityMock).toHaveBeenCalledWith("2020-01-02", expect.anything());
  } else {
    expect(actions.move).toHaveBeenCalledWith("a", { toDayId: "2020-01-02" });
  }
  expect(screen.getByRole("button", { name: "Day 2, Jan 2", hidden: true })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
});

it("follows an activity to the ideas, which the list of every day does not show", async () => {
  documentState.days = [
    { id: "2020-01-01", label: "", activities: [{ id: "a", title: "Train" }] },
    { id: "2020-01-02", label: "", activities: [] },
  ];
  documentState.ideas = [{ id: "b", title: "Museum", budget: 30 }];
  render(<PlannerView experience={experience} />);
  expect(screen.queryByText("Museum")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Train" }));
  await chooseSelectOption(screen.getByRole("combobox", { name: /^Change Day/ }), "Ideas");
  expect(actions.move).toHaveBeenCalledWith("a", { toDayId: "ideas" });
  fireEvent.click(screen.getByRole("button", { name: "Done" }));

  fireEvent.click(await screen.findByRole("button", { name: "Museum" }));
  expect(screen.getByRole("combobox", { name: "Change Day: Ideas" })).toBeInTheDocument();
  expect(screen.getByText("This counts in the budget once the idea has a day.")).toBeInTheDocument();
});

it("gives the ideas a day with one tap, shows the days, and takes it back with another", async () => {
  const putBack = vi.fn();
  actions.moveAll.mockReturnValue(putBack);
  documentState.days = [{ id: "2099-12-03", label: "", activities: [{ id: "a", title: "Train" }] }];
  documentState.ideas = [{ id: "b", title: "Museum" }];
  const view = () => (
    <>
      <PlannerView experience={{ ...experience }} />
      <Toaster />
    </>
  );
  const { rerender } = render(view());
  fireEvent.click(screen.getByRole("button", { name: /^Ideas/ }));
  expect(screen.queryByRole("button", { name: "Plan my days" })).not.toBeInTheDocument();

  documentState.ideas = [...documentState.ideas, { id: "c", title: "Park" }];
  rerender(view());
  fireEvent.click(screen.getByRole("button", { name: "Plan my days" }));
  expect(actions.moveAll).toHaveBeenCalledWith([
    { activityId: "b", toDayId: "2099-12-03" },
    { activityId: "c", toDayId: "2099-12-03" },
  ]);
  expect(screen.getByText("Train")).toBeInTheDocument();

  const message = await screen.findByRole("dialog", { name: "2 ideas now have a day" });
  fireEvent.click(within(message).getByRole("button", { name: "Undo" }));
  expect(putBack).toHaveBeenCalledOnce();
  expect(screen.getByText("Museum")).toBeInTheDocument();
  await waitFor(() => expect(message).not.toBeInTheDocument());
});

it("takes the undo away when the person leaves the trip", async () => {
  actions.moveAll.mockReturnValue(vi.fn());
  documentState.days = [{ id: "2099-12-03", label: "", activities: [] }];
  documentState.ideas = [
    { id: "b", title: "Museum" },
    { id: "c", title: "Park" },
  ];
  const page = (trip: ReactNode) => (
    <>
      {trip}
      <Toaster />
    </>
  );
  const { rerender } = render(page(<PlannerView experience={experience} />));
  fireEvent.click(screen.getByRole("button", { name: /^Ideas/ }));
  fireEvent.click(screen.getByRole("button", { name: "Plan my days" }));
  await screen.findByRole("button", { name: "Undo" });
  rerender(page(null));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument());
});

describe("PlannerView", () => {
  it("restores the initial title when blurred empty", async () => {
    render(<PlannerView experience={experience} />);

    const input = screen.getByLabelText("Planner title");
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);

    await waitFor(() => expect(input).toHaveValue("Trip"));
    expect(updatePlanMock).not.toHaveBeenCalled();
  });

  it("persists the title on blur", async () => {
    render(<PlannerView experience={experience} />);

    const input = screen.getByLabelText("Planner title");
    fireEvent.change(input, { target: { value: "New Title" } });
    fireEvent.blur(input);

    await waitFor(() => expect(updatePlanMock).toHaveBeenCalledWith({ planId: "p1", title: "New Title" }));
  });

  it("does not write an unchanged title and restores the last saved title after an empty edit", async () => {
    render(<PlannerView experience={experience} />);
    const input = screen.getByLabelText("Planner title");
    fireEvent.blur(input);
    expect(updatePlanMock).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "Saved title" } });
    fireEvent.blur(input);
    await waitFor(() => expect(input).not.toHaveAttribute("readonly"));
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);
    expect(input).toHaveValue("Saved title");
    expect(updatePlanMock).toHaveBeenCalledOnce();
  });

  it("keeps a failed title edit and saves it on the next blur", async () => {
    const toastError = vi.spyOn(toast, "error");
    updatePlanMock.mockRejectedValueOnce(new Error("offline"));
    render(<PlannerView experience={experience} />);
    const input = screen.getByLabelText("Planner title");
    fireEvent.change(input, { target: { value: "Retry this title" } });
    fireEvent.blur(input);
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("Could not save the trip title. Please try again.")
    );
    expect(input).toHaveValue("Retry this title");
    fireEvent.blur(input);
    await waitFor(() => expect(updatePlanMock).toHaveBeenCalledTimes(2));
  });

  it("prevents overlapping title requests while saving", async () => {
    let resolve!: () => void;
    updatePlanMock.mockImplementationOnce(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        })
    );
    render(<PlannerView experience={experience} />);
    const input = screen.getByLabelText("Planner title");
    fireEvent.change(input, { target: { value: "Save once" } });
    input.focus();
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(input).toHaveAttribute("readonly"));
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute("aria-busy", "true");
    expect(updatePlanMock).toHaveBeenCalledOnce();
    resolve();
    await waitFor(() => expect(input).not.toHaveAttribute("readonly"));
  });
});

it("keeps the draft after rejection and returns focus to Add after a successful retry", async () => {
  createActivityMock.mockReturnValueOnce(false);
  render(<PlannerView experience={experience} />);
  const trigger = screen.getByTestId("add-activity");
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.change(dialog.getByRole("spinbutton", { name: "Budget amount" }), { target: { value: "25" } });
  fireEvent.change(dialog.getByRole("textbox", { name: "Title" }), { target: { value: "New museum" } });
  expect(createActivityMock).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByTestId("activity-submit"));
  expect(dialog.getByRole("alert")).toBeInTheDocument();
  fireEvent.click(dialog.getByTestId("activity-submit"));
  expect(createActivityMock).toHaveBeenCalledTimes(2);
  expect(createActivityMock).toHaveBeenLastCalledWith(
    "2026-12-03",
    expect.objectContaining({ title: "New museum", budget: 25 })
  );
  await waitFor(() => expect(trigger).toHaveFocus());
});

it.each([true, false])("discards unsynced changes only after confirmation (%s)", (confirmed) => {
  documentState.error = new Error("Failed to sync");
  documentState.hasPendingChanges = true;
  render(<PlannerView experience={experience} />);
  fireEvent.click(screen.getByRole("button", { name: "Discard unsynced changes" }));
  const dialog = screen.getByRole("alertdialog", { name: "Discard unsynced changes" });
  fireEvent.click(within(dialog).getByRole("button", { name: confirmed ? "Discard" : "Cancel" }));
  expect(discardPendingMock).toHaveBeenCalledTimes(confirmed ? 1 : 0);
});

it("tells how old the trip is and that the edits are safe, instead of an error, without internet", () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  documentState.syncedAt = new Date().setHours(9, 5);
  documentState.error = new Error("Failed to fetch");
  documentState.hasPendingChanges = true;
  render(<PlannerView experience={experience} />);
  expect(
    screen.getByText(/^You're offline\. Last updated: 9:05\sAM\. Your changes will be saved/)
  ).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("offers retry without discard when initial synchronization fails", () => {
  documentState.error = new Error("Offline");
  render(<PlannerView experience={experience} />);
  expect(screen.getByRole("alert")).toHaveTextContent("The planner could not be synced.");
  expect(screen.queryByRole("button", { name: "Discard unsynced changes" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(actions.retry).toHaveBeenCalledOnce();
});
