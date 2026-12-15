import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import type { Entry } from "@/features/budget/types";

import { ExpenseList } from "./ExpenseList";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useFormatter: () => ({
    number: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat("en-US", options).format(value),
    dateTime: (value: Date) => value.toISOString(),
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

  expect(screen.getByRole("list", { name: "expenses" })).toBeInTheDocument();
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

it("disables expenses while the ledger is busy", () => {
  render(<ExpenseList days={[]} entries={[entry]} disabled loadStatus="ready" onRetry={vi.fn()} />);
  expect(screen.getByRole("button", { name: /Airport transfer/ })).toBeDisabled();
});
