import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, vi } from "vitest";

import { formatDay } from "@/features/activity/lib/dayOperations";
import type { Activity, DayPlan } from "@/features/activity/types";
import type { PlannerExperience } from "@/features/plan/services/PlanService";
import { PlanIdView } from "./planid-view";

const { updatePlanMock, createActivityMock, discardPendingMock, documentState, actions } = vi.hoisted(() => ({
  createActivityMock: vi.fn(),
  discardPendingMock: vi.fn(),
  actions: { update: vi.fn(), remove: vi.fn(), move: vi.fn(), retry: vi.fn() },
  documentState: { days: [] as DayPlan[], error: null as Error | null, hasPendingChanges: false },
  updatePlanMock: vi.fn().mockResolvedValue(undefined),
}));

const experience = {
  planId: "p1",
  destination: "Trip",
  viewerUserId: null,
  isDemo: false,
  isOwner: false,
  canManageMembers: false,
  initialDays: [],
  initialEntries: [],
} satisfies PlannerExperience;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/trpc/react", () => ({
  trpc: {
    viewer: {
      plan: {
        update: {
          useMutation: () => {
            const [state, setState] = useState<{ isPending: boolean; error: Error | null }>({
              isPending: false,
              error: null,
            });
            return {
              ...state,
              reset: () => setState({ isPending: false, error: null }),
              mutateAsync: async (...args: Parameters<typeof updatePlanMock>) => {
                setState({ isPending: true, error: null });
                try {
                  await updatePlanMock(...args);
                  setState({ isPending: false, error: null });
                } catch (error) {
                  setState({ isPending: false, error: error as Error });
                  throw error;
                }
              },
            };
          },
        },
      },
    },
  },
}));

vi.mock("@/modules/planner/hooks/usePlannerDocument", () => ({
  usePlannerDocument: () => ({
    planId: "p1",
    ...documentState,
    discardPending: discardPendingMock,
    createActivity: createActivityMock,
    updateActivity: actions.update,
    deleteActivity: actions.remove,
    moveActivity: actions.move,
    retryPending: actions.retry,
    dest: "Trip",
    destCoords: null,
    currentRange: undefined,
    handleRangeChange: vi.fn(),
  }),
}));

vi.mock("@/modules/planner/views/BudgetView", () => ({
  BudgetView: () => <div data-testid="budget-board" />,
}));

vi.mock("@/modules/planner/views/MapView", async () => {
  const { activityDialogHandle } = await import("./components/ActivityDialog");
  return {
    default: () => (
      <button type="button" onClick={() => activityDialogHandle.openWithPayload({ activityId: "a" })}>
        Map marker
      </button>
    ),
  };
});

vi.mock("@/ui/components/inputs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/ui/components/inputs")>()),
  DateRangePicker: () => null,
}));

async function chooseSelectOption(trigger: HTMLElement, label: string) {
  fireEvent.click(trigger);
  fireEvent.keyDown(await screen.findByRole("option", { name: label }), { key: "Enter" });
}

beforeEach(() => {
  vi.clearAllMocks();
  createActivityMock.mockImplementation((_dayId: string, activity: Activity) =>
    Boolean(activity.title.trim())
  );
  documentState.days = [{ id: "2026-12-03", label: "Day 1", activities: [] }];
  documentState.error = null;
  documentState.hasPendingChanges = false;
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("keeps the selected itinerary day across view changes when opening a marker from another day", async () => {
  documentState.days = [
    { id: "2026-12-03", label: "", activities: [{ id: "a", title: "Train" }] },
    { id: "2026-12-04", label: "", activities: [] },
  ];
  render(<PlanIdView experience={experience} />);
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

it("opens on the current day during the trip until another day is chosen", () => {
  const today = formatDay(new Date()).id;
  documentState.days = [
    { id: "2020-01-01", label: "", activities: [{ id: "a", title: "Train" }] },
    { id: today, label: "", activities: [{ id: "b", title: "Museum" }] },
  ];
  render(<PlanIdView experience={experience} />);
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
  render(<PlanIdView experience={experience} />);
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

describe("PlanIdView", () => {
  it("restores the initial title when blurred empty", async () => {
    render(<PlanIdView experience={experience} />);

    const input = screen.getByLabelText("Planner title");
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);

    await waitFor(() => expect(input).toHaveValue("Trip"));
    expect(updatePlanMock).not.toHaveBeenCalled();
  });

  it("persists the title on blur when editable", async () => {
    render(<PlanIdView experience={experience} />);

    const input = screen.getByLabelText("Planner title");
    fireEvent.change(input, { target: { value: "New Title" } });
    fireEvent.blur(input);

    await waitFor(() => expect(updatePlanMock).toHaveBeenCalledWith({ planId: "p1", title: "New Title" }));
  });

  it("does not write an unchanged title and restores the last saved title after an empty edit", async () => {
    render(<PlanIdView experience={experience} />);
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

  it("keeps a failed title edit visible and offers a retry", async () => {
    updatePlanMock.mockRejectedValueOnce(new Error("offline"));
    render(<PlanIdView experience={experience} />);
    const input = screen.getByLabelText("Planner title");
    fireEvent.change(input, { target: { value: "Retry this title" } });
    fireEvent.blur(input);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the trip title");
    expect(input).toHaveValue("Retry this title");
    expect(input).toHaveAttribute("aria-invalid", "true");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(updatePlanMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("clears a failed title error when the title changes", async () => {
    updatePlanMock.mockRejectedValueOnce(new Error("offline"));
    render(<PlanIdView experience={experience} />);
    const input = screen.getByLabelText("Planner title");
    fireEvent.change(input, { target: { value: "Failed title" } });
    fireEvent.blur(input);
    expect(await screen.findByRole("alert")).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "Edited title" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("prevents overlapping title requests while saving", async () => {
    let resolve!: () => void;
    updatePlanMock.mockImplementationOnce(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        })
    );
    render(<PlanIdView experience={experience} />);
    const input = screen.getByLabelText("Planner title");
    fireEvent.change(input, { target: { value: "Save once" } });
    input.focus();
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(input).toHaveAttribute("readonly");
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute("aria-busy", "true");
    expect(updatePlanMock).toHaveBeenCalledOnce();
    resolve();
    await waitFor(() => expect(input).not.toHaveAttribute("readonly"));
  });
});

it("keeps the draft after rejection and returns focus to Add after a successful retry", async () => {
  createActivityMock.mockReturnValueOnce(false);
  render(<PlanIdView experience={experience} />);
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
  render(<PlanIdView experience={experience} />);
  fireEvent.click(screen.getByRole("button", { name: "Discard unsynced changes" }));
  const dialog = screen.getByRole("alertdialog", { name: "Discard unsynced changes" });
  fireEvent.click(within(dialog).getByRole("button", { name: confirmed ? "Discard" : "Cancel" }));
  expect(discardPendingMock).toHaveBeenCalledTimes(confirmed ? 1 : 0);
});

it("offers retry without discard when initial synchronization fails", () => {
  documentState.error = new Error("Offline");
  render(<PlanIdView experience={experience} />);
  expect(screen.getByRole("alert")).toHaveTextContent("The planner could not be synced.");
  expect(screen.queryByRole("button", { name: "Discard unsynced changes" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(actions.retry).toHaveBeenCalledOnce();
});
