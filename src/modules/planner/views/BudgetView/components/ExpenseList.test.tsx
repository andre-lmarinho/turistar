import { render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import type { Entry } from "@/features/budget/types";

import { ExpenseList } from "./ExpenseList";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useFormatter: () => ({
    number: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat("en-US", options).format(value),
    dateTime: (value: Date) => value.toISOString().slice(0, 10),
  }),
}));

const entry: Entry = {
  id: "entry-1",
  description: "Airport transfer",
  category: "transport",
  amount: 25,
};

it("renders the expense list and its empty state", () => {
  const onRetry = vi.fn();
  const { rerender } = render(
    <ExpenseList days={[]} entries={[entry]} disabled={false} loadStatus="ready" onRetry={onRetry} />
  );

  expect(screen.getByRole("list", { name: "wholeTrip" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /categoryTransport Airport transfer/ })).toBeInTheDocument();

  rerender(<ExpenseList days={[]} entries={[]} disabled={false} loadStatus="ready" onRetry={onRetry} />);
  expect(screen.getByText("noExpensesYet")).toBeInTheDocument();
  expect(screen.queryByRole("list")).not.toBeInTheDocument();
});

it("does not call the trip empty when only activities have costs", () => {
  render(
    <ExpenseList
      days={[
        { id: "2026-12-07", label: "Day 1", activities: [{ id: "museum", title: "Museum", budget: 40 }] },
      ]}
      entries={[]}
      disabled={false}
      loadStatus="ready"
      onRetry={vi.fn()}
    />
  );
  expect(screen.queryByText("noExpensesYet")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Museum/ })).toBeInTheDocument();
});

it("groups costs by day, after the costs of the whole trip", () => {
  render(
    <ExpenseList
      days={[
        { id: "2026-12-07", label: "Day 1", activities: [{ id: "museum", title: "Museum", budget: 40 }] },
        { id: "2026-12-08", label: "Day 2", activities: [{ id: "walk", title: "Free walk" }] },
      ]}
      entries={[
        { ...entry, id: "outside", description: "Late fee", day: "2026-12-20" },
        { ...entry, id: "lunch", description: "Lunch", day: "2026-12-07" },
        entry,
      ]}
      disabled={false}
      loadStatus="ready"
      onRetry={vi.fn()}
    />
  );
  expect(screen.getAllByRole("heading", { level: 4 }).map((heading) => heading.textContent)).toEqual([
    "wholeTrip",
    "2026-12-07",
    "2026-12-20",
  ]);
  const firstDay = within(screen.getByRole("list", { name: "2026-12-07" })).getAllByRole("button");
  expect(firstDay).toHaveLength(2);
  expect(firstDay[0]).toHaveTextContent("Museum");
  expect(firstDay[1]).toHaveTextContent("Lunch");
  expect(screen.queryByText("Free walk")).not.toBeInTheDocument();
});

it("disables expenses while the ledger is busy", () => {
  render(<ExpenseList days={[]} entries={[entry]} disabled loadStatus="ready" onRetry={vi.fn()} />);
  expect(screen.getByRole("button", { name: /Airport transfer/ })).toBeDisabled();
});
