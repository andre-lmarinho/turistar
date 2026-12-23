import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Activity, DayPlan } from "@/features/activity/types";
import { Dialog } from "@/ui/components/overlays";
import { activityDialogHandle } from "../components/ActivityDialog";

import { BoardView } from "./BoardView";

const shared = vi.hoisted(() => ({
  useDragHandlersMock: vi.fn(),
  sortablePointerDown: vi.fn(),
}));

vi.mock("@dnd-kit/core", () => ({
  DndContext: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DragOverlay: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  useDroppable: () => ({ setNodeRef: vi.fn() }),
}));

vi.mock("@dnd-kit/sortable", () => ({
  SortableContext: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  useSortable: () => ({
    attributes: {},
    listeners: { onPointerDown: shared.sortablePointerDown, onKeyDown: vi.fn() },
    setNodeRef: vi.fn(),
    isDragging: false,
  }),
}));

vi.mock("@/modules/planner/hooks/useDragHandlers", () => ({
  useDragHandlers: (...args: unknown[]) => shared.useDragHandlersMock(...args),
}));

const activity: Activity = { id: "a1", title: "Museum" };
const days: DayPlan[] = [
  { id: "2021-07-05", label: "Mon, Jul 05", activities: [activity] },
  { id: "2021-07-06", label: "Tue, Jul 06", activities: [] },
];

function renderDialogPayload() {
  render(
    <Dialog handle={activityDialogHandle}>
      {({ payload }) => (
        <output>{payload && ("dayId" in payload ? payload.dayId : payload.activityId)}</output>
      )}
    </Dialog>
  );
}

beforeEach(() => {
  shared.useDragHandlersMock.mockReturnValue({
    activeId: null,
    destination: null,
    sensors: [],
    handleDragStart: vi.fn(),
    handleDragOver: vi.fn(),
    handleDragEnd: vi.fn(),
    handleDragCancel: vi.fn(),
  });
});

describe("BoardView", () => {
  it("renders days and activities", () => {
    render(<BoardView days={days} onActivityMove={vi.fn()} />);

    expect(screen.getByText("Mon, Jul 5")).toBeInTheDocument();
    expect(screen.getByText("Museum")).toBeInTheDocument();
    expect(screen.getByText("Tue, Jul 6")).toBeInTheDocument();
  });

  it("opens the activity dialog for the day", () => {
    renderDialogPayload();
    render(<BoardView days={days} onActivityMove={vi.fn()} />);

    fireEvent.click(screen.getAllByRole("button", { name: "Add activity" })[0]);

    expect(screen.getByRole("status")).toHaveTextContent(days[0].id);
  });

  it("starts a drag only once when pressing the drag handle", () => {
    render(<BoardView days={days} onActivityMove={vi.fn()} />);
    fireEvent.pointerDown(screen.getByRole("button", { name: "Reorder activity: Museum" }));

    expect(shared.sortablePointerDown).toHaveBeenCalledTimes(1);
  });
});

it.each(["preview", "removed"])(
  "renders the current days and resolves the drag overlay by ID (%s)",
  (activeId) => {
    const preview = { id: "preview", title: "New remote title" };
    const state = shared.useDragHandlersMock();
    shared.useDragHandlersMock.mockReturnValue({
      ...state,
      activeId,
    });
    render(<BoardView days={[{ ...days[0], activities: [activity, preview] }]} onActivityMove={vi.fn()} />);
    expect(screen.getAllByText("New remote title")).toHaveLength(activeId === "preview" ? 2 : 1);
    expect(screen.getAllByRole("button", { name: "New remote title", hidden: true })).toHaveLength(1);
    expect(screen.getAllByText("Museum")).toHaveLength(1);
  }
);

it("opens the selected activity", () => {
  renderDialogPayload();
  render(<BoardView days={days} onActivityMove={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Museum" }));
  expect(screen.getByRole("status")).toHaveTextContent(activity.id);
});

it("stops background drag scrolling when the mouse is released", () => {
  render(<BoardView days={days} onActivityMove={vi.fn()} />);
  const board = screen.getByRole("list", { name: "Days" });
  fireEvent.mouseDown(board, { clientX: 100 });
  fireEvent.mouseMove(document, { clientX: 40 });
  expect(board.scrollLeft).toBe(60);
  fireEvent.mouseUp(document);
  fireEvent.mouseMove(document, { clientX: 0 });
  expect(board.scrollLeft).toBe(60);
});
