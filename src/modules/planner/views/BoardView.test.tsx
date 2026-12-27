import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderDialogPayload } from "@tests/utils/dialogPayload";
import { describe, expect, it, vi } from "vitest";
import type { Activity, DayPlan } from "@/features/activity/types";

import { BoardView } from "./BoardView";

const activity: Activity = { id: "a1", title: "Museum" };
const days: DayPlan[] = [
  { id: "2021-07-05", label: "Mon, Jul 05", activities: [activity] },
  { id: "2021-07-06", label: "Tue, Jul 06", activities: [] },
];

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

it("shows the current text of the activity that is being dragged, and nothing once someone removes it", async () => {
  const board = (activities: Activity[]) => (
    <BoardView
      ideas={[]}
      days={[{ ...days[0], activities }]}
      onActivityMove={vi.fn()}
      onIdeasPlan={vi.fn()}
      stays={[]}
    />
  );
  const { rerender } = render(board([activity]));
  fireEvent.keyDown(screen.getByRole("button", { name: "Reorder activity: Museum" }), { code: "Space" });
  await waitFor(() => expect(screen.getAllByText("Museum")).toHaveLength(2));

  rerender(board([{ ...activity, title: "New remote title" }]));
  expect(screen.getAllByText("New remote title")).toHaveLength(2);
  expect(screen.getAllByRole("button", { name: "New remote title", hidden: true })).toHaveLength(1);

  rerender(board([]));
  expect(screen.queryByText("New remote title")).not.toBeInTheDocument();
});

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
