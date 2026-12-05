import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import type { Entry } from "@/features/budget/types";

import { ExpenseList } from "./ExpenseList";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useFormatter: () => ({
    number: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat("en-US", options).format(value),
  }),
}));

const entry: Entry = {
  id: "entry-1",
  description: "Airport transfer",
  category: "transport",
  amount: 25,
};

it("renders the expense list and its empty state", () => {
  const onDelete = vi.fn().mockResolvedValue(true);
  const onRetry = vi.fn();
  const { rerender } = render(
    <ExpenseList
      entries={[entry]}
      disabled={false}
      loadStatus="ready"
      onRetry={onRetry}
      onDelete={onDelete}
    />
  );

  expect(screen.getByRole("list", { name: "expenses" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Airport transfer" })).toBeInTheDocument();
  expect(screen.getByText("25.00")).toBeInTheDocument();

  rerender(
    <ExpenseList entries={[]} disabled={false} loadStatus="ready" onRetry={onRetry} onDelete={onDelete} />
  );
  expect(screen.getByText("noExpensesYet")).toBeInTheDocument();
  expect(screen.queryByRole("list")).not.toBeInTheDocument();
});

it("disables the delete button while the ledger is busy", () => {
  render(<ExpenseList entries={[entry]} disabled loadStatus="ready" onRetry={vi.fn()} onDelete={vi.fn()} />);
  expect(screen.getByRole("button", { name: "deleteEntry" })).toBeDisabled();
});
