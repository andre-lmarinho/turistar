import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { Activity, DayPlan } from "@/features/activity/types";
import { Dialog } from "@/ui/components/overlays";
import { activityDialogHandle } from "../components/ActivityDialog";

import { BoardView } from "./BoardView";

vi.mock("@dnd-kit/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@dnd-kit/core")>()),
  DragOverlay: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

const useDragHandlers = vi.hoisted(() => vi.fn());

vi.mock(import("@/modules/planner/hooks/useDragHandlers"), async (importOriginal) => {
  const original = await importOriginal();
  useDragHandlers.mockImplementation(original.useDragHandlers);
  return { ...original, useDragHandlers };
});

const activity: Activity = { id: "a1", title: "Museum" };
const days: DayPlan[] = [
  { id: "2021-07-05", label: "Mon, Jul 05", activities: [activity] },
  { id: "2021-07-06", label: "Tue, Jul 06", activities: [] },
];

function renderDialogPayload() {
  render(
    <Dialog handle={activityDialogHandle}>
      {({ payload }) => (
        <output aria-label="Dialog payload">
          {payload && ("dayId" in payload ? payload.dayId : payload.activityId)}
        </output>
      )}
    </Dialog>
  );
}

describe("BoardView", () => {
  it("renders days and activities", () => {
    render(<BoardView ideas={[]} days={days} onActivityMove={vi.fn()} onIdeasPlan={vi.fn()} stays={[]} />);

    expect(screen.getByText("Mon, Jul 5")).toBeInTheDocument();
    expect(screen.getByText("Museum")).toBeInTheDocument();
    expect(screen.getByText("Tue, Jul 6")).toBeInTheDocument();
  });

  it("opens the activity dialog for the day", () => {
    renderDialogPayload();
    render(<BoardView ideas={[]} days={days} onActivityMove={vi.fn()} onIdeasPlan={vi.fn()} stays={[]} />);

    fireEvent.click(screen.getAllByRole("button", { name: "Add activity" })[0]);

    expect(screen.getByRole("status", { name: "Dialog payload" })).toHaveTextContent(days[0].id);
  });
});

it.each(["preview", "removed"])(
  "renders the current days and resolves the drag overlay by ID (%s)",
  (activeId) => {
    const preview = { id: "preview", title: "New remote title" };
    useDragHandlers.mockReturnValueOnce({ activeId, destination: null, sensors: [] });
    render(
      <BoardView
        ideas={[]}
        days={[{ ...days[0], activities: [activity, preview] }]}
        onActivityMove={vi.fn()}
        onIdeasPlan={vi.fn()}
        stays={[]}
      />
    );
    expect(screen.getAllByText("New remote title")).toHaveLength(activeId === "preview" ? 2 : 1);
    expect(screen.getAllByRole("button", { name: "New remote title", hidden: true })).toHaveLength(1);
    expect(screen.getAllByText("Museum")).toHaveLength(1);
  }
);

it("opens the selected activity", () => {
  renderDialogPayload();
  render(<BoardView ideas={[]} days={days} onActivityMove={vi.fn()} onIdeasPlan={vi.fn()} stays={[]} />);
  fireEvent.click(screen.getByRole("button", { name: "Museum" }));
  expect(screen.getByRole("status", { name: "Dialog payload" })).toHaveTextContent(activity.id);
});

it("stops background drag scrolling when the mouse is released", () => {
  render(<BoardView ideas={[]} days={days} onActivityMove={vi.fn()} onIdeasPlan={vi.fn()} stays={[]} />);
  const board = screen.getByRole("list", { name: "Days" });
  fireEvent.mouseDown(board, { clientX: 100 });
  fireEvent.mouseMove(document, { clientX: 40 });
  expect(board.scrollLeft).toBe(60);
  fireEvent.mouseUp(document);
  fireEvent.mouseMove(document, { clientX: 0 });
  expect(board.scrollLeft).toBe(60);
});
