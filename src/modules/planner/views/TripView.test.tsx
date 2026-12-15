import { fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Activity, DayPlan } from "@/features/activity/types";
import en from "@/i18n/locales/en.json";
import pt from "@/i18n/locales/pt-BR.json";
import { Dialog } from "@/ui/components/overlays";
import { activityDialogHandle } from "../components/ActivityDialog";
import { TripView } from "./TripView";

const shared = vi.hoisted(() => ({ useDragHandlers: vi.fn() }));
vi.mock("@dnd-kit/core", () => ({
  DndContext: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DragOverlay: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  useDroppable: () => ({ setNodeRef: vi.fn() }),
}));
vi.mock("@dnd-kit/sortable", () => ({
  SortableContext: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  useSortable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: vi.fn(),
    isDragging: false,
  }),
}));
vi.mock("@dnd-kit/modifiers", () => ({
  restrictToWindowEdges: vi.fn(),
}));

vi.mock("@/modules/planner/hooks/useDragHandlers", () => ({
  useDragHandlers: (...args: unknown[]) => shared.useDragHandlers(...args),
}));
vi.mock(import("@/ui/components/overlays"), async (importOriginal) => ({
  ...(await importOriginal()),
  Tooltip: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
const activity: Activity = { id: "activity-1", title: "Museum" };
const days: DayPlan[] = [
  { id: "2021-07-05", label: "Mon, Jul 05", activities: [activity] },
  { id: "2021-07-06", label: "Tue, Jul 06", activities: [] },
];

beforeEach(() => {
  shared.useDragHandlers.mockReturnValue({
    activeId: null,
    destination: null,
    sensors: [],
    handleDragStart: vi.fn(),
    handleDragOver: vi.fn(),
    handleDragEnd: vi.fn(),
    handleDragCancel: vi.fn(),
  });
});

function renderDialogPayload() {
  render(
    <Dialog handle={activityDialogHandle}>
      {({ payload }) => (
        <output>{payload && ("dayId" in payload ? payload.dayId : payload.activityId)}</output>
      )}
    </Dialog>
  );
}

describe("TripView", () => {
  it("renders the itinerary and selects an activity", () => {
    renderDialogPayload();
    render(<TripView selectedDayId={null} onSelectDay={vi.fn()} days={days} onActivityMove={vi.fn()} />);
    expect(within(screen.getByRole("list")).getAllByRole("listitem")[0]).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Museum" }).closest("article")).toHaveClass(
      "bg-card",
      "hover:bg-interactive-hover"
    );
    fireEvent.click(screen.getByRole("button", { name: "Museum" }));
    expect(screen.getByRole("status")).toHaveTextContent(activity.id);
  });
  it("shows the activity time range beside its address", () => {
    const scheduledActivity = {
      ...activity,
      startTime: "09:00",
      duration: 1.5,
      address: "12 Example Street",
    };
    render(
      <TripView
        selectedDayId={null}
        onSelectDay={vi.fn()}
        days={[{ ...days[0], activities: [scheduledActivity] }]}
        onActivityMove={vi.fn()}
      />
    );

    expect(screen.getByText("12 Example Street")).toHaveClass("truncate");
    expect(screen.getByText("09:00–10:30").parentElement).toContainElement(
      screen.getByText("12 Example Street")
    );
  });
  it("shows the start time of an activity without a duration", () => {
    render(
      <TripView
        selectedDayId={null}
        onSelectDay={vi.fn()}
        days={[{ ...days[0], activities: [{ ...activity, startTime: "09:00" }] }]}
        onActivityMove={vi.fn()}
      />
    );
    expect(screen.getByText("09:00")).toBeInTheDocument();
  });
  it("hides a failed activity image and retries when its URL changes", () => {
    const imageActivity = { ...activity, imageUrl: "/broken.jpg" };
    const imageDays = [{ ...days[0], activities: [imageActivity] }, days[1]];
    const props = {
      days: imageDays,
      selectedDayId: null,
      onSelectDay: vi.fn(),
      onActivityMove: vi.fn(),
    };
    const { container, rerender } = render(<TripView {...props} />);
    const image = container.querySelector("img");

    if (!image) throw new Error("Activity image should render");
    fireEvent.error(image);
    expect(container.querySelector("img")).not.toBeInTheDocument();

    const updatedActivity = { ...imageActivity, imageUrl: "/new.jpg" };
    const updatedDays = [{ ...days[0], activities: [updatedActivity] }, days[1]];
    rerender(<TripView {...props} days={updatedDays} />);
    expect(container.querySelector("img")).toHaveAttribute("src", "/new.jpg");
  });
  it("shows only the selected day and adds to it", () => {
    renderDialogPayload();
    render(
      <TripView selectedDayId={days[1].id} onSelectDay={vi.fn()} days={days} onActivityMove={vi.fn()} />
    );
    expect(screen.queryByText("Museum")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add activity" }));
    expect(screen.getByRole("status")).toHaveTextContent(days[1].id);
  });
  it("chooses one day or every day", () => {
    const onSelectDay = vi.fn();
    render(
      <TripView selectedDayId={days[0].id} onSelectDay={onSelectDay} days={days} onActivityMove={vi.fn()} />
    );
    expect(screen.getByRole("button", { name: "Day 1, Jul 5" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Day 2, Jul 6" }));
    expect(onSelectDay).toHaveBeenLastCalledWith(days[1].id);
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(onSelectDay).toHaveBeenLastCalledWith(null);
  });
});

it.each(["preview", "removed"])(
  "renders the current days and resolves the drag overlay by ID (%s)",
  (activeId) => {
    const preview = { id: "preview", title: "New remote title" };
    const state = shared.useDragHandlers();
    shared.useDragHandlers.mockReturnValue({
      ...state,
      activeId,
    });
    render(
      <TripView
        selectedDayId={null}
        onSelectDay={vi.fn()}
        days={[{ ...days[0], activities: [activity, preview] }]}
        onActivityMove={vi.fn()}
      />
    );
    expect(screen.getAllByText("New remote title")).toHaveLength(activeId === "preview" ? 2 : 1);
    expect(screen.getAllByText("Museum")).toHaveLength(1);
  }
);

it("selects an activity without selecting from its drag handle", () => {
  renderDialogPayload();
  render(<TripView selectedDayId={null} onSelectDay={vi.fn()} days={days} onActivityMove={vi.fn()} />);
  const card = screen.getByRole("button", { name: "Museum" });
  const dragHandle = screen.getByTestId("activity-drag-handle");
  fireEvent.click(dragHandle);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  expect(card.tagName).toBe("BUTTON");
  expect(card.contains(dragHandle)).toBe(false);
  fireEvent.click(card);
  expect(screen.getByRole("status")).toHaveTextContent(activity.id);
});

it("changes the date language without shifting the trip day in a western timezone", () => {
  const view = <TripView selectedDayId={null} onSelectDay={vi.fn()} days={days} onActivityMove={vi.fn()} />;
  const { rerender } = render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="America/Sao_Paulo">
      {view}
    </NextIntlClientProvider>
  );
  renderDialogPayload();
  rerender(
    <NextIntlClientProvider locale="pt-BR" messages={pt} timeZone="America/Sao_Paulo">
      <TripView selectedDayId={null} onSelectDay={vi.fn()} days={days} onActivityMove={vi.fn()} />
    </NextIntlClientProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: "Museum" }));
  expect(screen.getByRole("status")).toHaveTextContent(activity.id);
});
