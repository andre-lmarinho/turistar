import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, vi } from "vitest";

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

vi.mock("@/modules/planner/views/MapView", () => ({
  __esModule: true,
  default: () => <div data-testid="map-board" />,
}));

vi.mock("@/modules/planner/components/ActivityDialog", () => ({
  ActivityDialog: ({
    activity,
    onSave,
    onDelete,
    onClose,
    onDayChange,
    onPositionChange,
  }: {
    activity: Activity | null;
    onSave: (patch: Partial<Activity>) => void;
    onDelete: () => void;
    onClose: () => void;
    onDayChange: (dayId: string) => void;
    onPositionChange: (index: number) => void;
  }) =>
    activity ? (
      <div>
        <button type="button" onClick={onDelete}>
          Delete selected
        </button>
        <button type="button" onClick={onClose}>
          Close editor
        </button>
        <button type="button" onClick={() => onDayChange("day-2")}>
          Move day
        </button>
        <button type="button" onClick={() => onPositionChange(0)}>
          Move first
        </button>
        <button type="button" onClick={() => onPositionChange(99)}>
          Move last
        </button>
        <span data-testid="editor-title">{activity.title}</span>
        <button type="button" onClick={() => onSave({ budget: 25 })}>
          Set draft details
        </button>
        <button type="button" onClick={() => onSave({ title: "New museum" })}>
          Name draft
        </button>
      </div>
    ) : null,
}));

vi.mock("@/ui/components/calendar", () => ({
  DateRangePicker: () => null,
}));

beforeEach(() => {
  vi.clearAllMocks();
  createActivityMock.mockImplementation((_dayId: string, activity: Activity) =>
    Boolean(activity.title.trim())
  );
  documentState.days = [{ id: "day-1", label: "Day 1", activities: [] }];
  documentState.error = null;
  documentState.hasPendingChanges = false;
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("keeps the selected itinerary day across view changes without viewport state", () => {
  documentState.days = [
    { id: "2026-12-03", label: "", activities: [] },
    { id: "2026-12-04", label: "", activities: [{ id: "a", title: "Train" }] },
  ];
  render(<PlanIdView experience={experience} />);
  expect(screen.getByTestId("planner-mode-kanban")).toBeInTheDocument();
  expect(screen.getByTestId("planner-mode-map")).toBeInTheDocument();
  expect(screen.getAllByText("Train").length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole("button", { name: "Dec 4" }));
  fireEvent.click(screen.getByTestId("planner-mode-map"));
  expect(screen.queryByText("Train")).not.toBeInTheDocument();
  fireEvent.click(screen.getByTestId("planner-mode-overview"));
  expect(screen.getAllByText("Train").length).toBeGreaterThan(0);
  fireEvent.click(screen.getByTestId("planner-mode-map"));
  fireEvent.click(screen.getByTestId("planner-mode-kanban"));
  expect(screen.getAllByText("Train").length).toBeGreaterThan(0);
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

it("preserves edits made to a new activity before its title is entered", () => {
  render(<PlanIdView experience={experience} />);
  fireEvent.click(screen.getAllByRole("button", { name: /add activity/i })[0]);
  fireEvent.click(screen.getByRole("button", { name: "Set draft details" }));
  expect(createActivityMock).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Name draft" }));
  expect(createActivityMock).toHaveBeenCalledWith(
    "day-1",
    expect.objectContaining({ title: "New museum", budget: 25 })
  );
});

it("keeps the draft and its fields when creation is rejected", () => {
  createActivityMock.mockReturnValue(false);
  render(<PlanIdView experience={experience} />);
  fireEvent.click(screen.getAllByRole("button", { name: /add activity/i })[0]);
  fireEvent.click(screen.getByRole("button", { name: "Set draft details" }));
  fireEvent.click(screen.getByRole("button", { name: "Name draft" }));
  expect(screen.getByTestId("editor-title")).toHaveTextContent("New museum");
  fireEvent.click(screen.getByRole("button", { name: "Name draft" }));
  expect(screen.getByTestId("editor-title")).toHaveTextContent("New museum");
  createActivityMock.mockReturnValue(true);
  fireEvent.click(screen.getByRole("button", { name: "Name draft" }));
  expect(createActivityMock).toHaveBeenLastCalledWith(
    "day-1",
    expect.objectContaining({ title: "New museum", budget: 25 })
  );
});

it.each([true, false])("clears the editor only after confirming discard (%s)", (confirmed) => {
  documentState.days[0].activities = [{ id: "a1", title: "Saved activity" }];
  documentState.error = new Error("Failed to sync");
  documentState.hasPendingChanges = true;
  render(<PlanIdView experience={experience} />);
  fireEvent.click(screen.getAllByText("Saved activity")[0]);
  expect(screen.getByTestId("editor-title")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Discard unsynced changes" }));
  const dialog = screen.getByRole("alertdialog", { name: "Discard unsynced changes" });
  fireEvent.click(within(dialog).getByRole("button", { name: confirmed ? "Discard" : "Cancel" }));
  expect(discardPendingMock).toHaveBeenCalledTimes(confirmed ? 1 : 0);
  if (confirmed) expect(screen.queryByTestId("editor-title")).not.toBeInTheDocument();
  else expect(screen.getByTestId("editor-title")).toBeInTheDocument();
});

it("updates, reorders and moves the selected activity by ID", () => {
  documentState.days[0].activities = [
    { id: "a1", title: "Saved activity" },
    { id: "a2", title: "Other activity" },
  ];
  render(<PlanIdView experience={experience} />);
  fireEvent.click(screen.getAllByText("Saved activity")[0]);
  fireEvent.click(screen.getByRole("button", { name: "Name draft" }));
  expect(actions.update).toHaveBeenCalledWith("a1", { title: "New museum" });
  expect(createActivityMock).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Move first" }));
  expect(actions.move).toHaveBeenLastCalledWith("a1", { toDayId: "day-1", beforeActivityId: "a2" });
  fireEvent.click(screen.getByRole("button", { name: "Move last" }));
  expect(actions.move).toHaveBeenLastCalledWith("a1", { toDayId: "day-1", beforeActivityId: undefined });
  fireEvent.click(screen.getByRole("button", { name: "Move day" }));
  expect(actions.move).toHaveBeenLastCalledWith("a1", { toDayId: "day-2" });
  fireEvent.click(screen.getByRole("button", { name: "Delete selected" }));
  expect(actions.remove).toHaveBeenCalledExactlyOnceWith("a1");
  expect(screen.queryByTestId("editor-title")).not.toBeInTheDocument();
});

it("changes a draft's day locally and only creates it after accepting a title", () => {
  createActivityMock.mockReturnValue(false);
  render(<PlanIdView experience={experience} />);
  fireEvent.click(screen.getAllByRole("button", { name: /add activity/i })[0]);
  fireEvent.click(screen.getByRole("button", { name: "Move day" }));
  fireEvent.click(screen.getByRole("button", { name: "Move first" }));
  expect(actions.move).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Name draft" }));
  expect(createActivityMock).toHaveBeenCalledWith("day-2", expect.objectContaining({ title: "New museum" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete selected" }));
  expect(actions.remove).not.toHaveBeenCalled();
  expect(screen.queryByTestId("editor-title")).not.toBeInTheDocument();
});

it("closes a draft without saving it", () => {
  render(<PlanIdView experience={experience} />);
  fireEvent.click(screen.getAllByRole("button", { name: /add activity/i })[0]);
  fireEvent.click(screen.getByRole("button", { name: "Close editor" }));
  expect(screen.queryByTestId("editor-title")).not.toBeInTheDocument();
  expect(createActivityMock).not.toHaveBeenCalled();
});

it("offers retry without discard when initial synchronization fails", () => {
  documentState.error = new Error("Offline");
  render(<PlanIdView experience={experience} />);
  expect(screen.getByRole("alert")).toHaveTextContent("The planner could not be synced.");
  expect(screen.queryByRole("button", { name: "Discard unsynced changes" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(actions.retry).toHaveBeenCalledOnce();
});
