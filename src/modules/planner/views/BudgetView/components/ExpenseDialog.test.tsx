import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import type { Entry } from "@/features/budget/types";

import { ExpenseDialog, ExpenseDialogTrigger, expenseDialogHandle } from "./ExpenseDialog";

const intl = vi.hoisted(() => ({ locale: "en-US" }));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useFormatter: () => ({
    number: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat(intl.locale, options).format(value),
    dateTime: (value: Date) => value.toISOString().slice(0, 10),
  }),
}));

const entry: Entry = {
  id: "entry-1",
  description: "Airport transfer",
  category: "transport",
  amount: 25,
};

function createLedger(
  overrides: { saveEntry?: () => Promise<boolean>; removeEntry?: () => Promise<boolean> } = {}
) {
  return {
    saveEntry: vi.fn(overrides.saveEntry ?? (() => Promise.resolve(true))),
    removeEntry: vi.fn(overrides.removeEntry ?? (() => Promise.resolve(true))),
    isBusy: false,
    isPending: false,
  };
}

function Harness({
  ledger,
  payload,
  triggerLabel = "Add expense",
}: {
  ledger: ReturnType<typeof createLedger>;
  payload?: Entry;
  triggerLabel?: string;
}) {
  return (
    <>
      <ExpenseDialogTrigger payload={payload} aria-label={payload ? triggerLabel : undefined}>
        {triggerLabel}
      </ExpenseDialogTrigger>
      <ExpenseDialog
        ledger={ledger}
        days={["2026-12-07", "2026-12-08"].map((id) => ({ id, label: id, activities: [] }))}
      />
    </>
  );
}

afterEach(() => {
  intl.locale = "en-US";
  cleanup();
  act(() => expenseDialogHandle.close());
});

it("opens a blank form, validates required fields, and does not save invalid values", async () => {
  const ledger = createLedger();
  render(<Harness ledger={ledger} />);
  fireEvent.click(screen.getByRole("button", { name: "Add expense" }));

  expect(screen.getByRole("heading", { name: "addExpense" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "saveEntry" }));

  await waitFor(() => expect(screen.getByText("expenseDescriptionRequired")).toBeInTheDocument());
  expect(screen.getByText("expenseAmountInvalid")).toBeInTheDocument();
  expect(ledger.saveEntry).not.toHaveBeenCalled();
});

it("trims the description, parses the amount, and closes after a successful save", async () => {
  const ledger = createLedger();
  render(<Harness ledger={ledger} />);
  fireEvent.click(screen.getByRole("button", { name: "Add expense" }));

  fireEvent.change(screen.getByLabelText("descriptionLabel"), { target: { value: "  Lunch  " } });
  fireEvent.change(screen.getByLabelText("amountLabel"), { target: { value: "12.50" } });
  fireEvent.click(screen.getByRole("combobox", { name: "categoryLabel" }));
  fireEvent.keyDown(await screen.findByRole("option", { name: "categoryFood" }), { key: "Enter" });
  fireEvent.click(screen.getByRole("button", { name: "saveEntry" }));

  await waitFor(() =>
    expect(ledger.saveEntry).toHaveBeenCalledWith({
      description: "Lunch",
      category: "food",
      amount: 12.5,
      day: null,
    })
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

it("keeps the dialog and entered values when saving fails", async () => {
  const ledger = createLedger({ saveEntry: () => Promise.resolve(false) });
  render(<Harness ledger={ledger} />);
  fireEvent.click(screen.getByRole("button", { name: "Add expense" }));

  fireEvent.change(screen.getByLabelText("descriptionLabel"), { target: { value: "Lunch" } });
  fireEvent.change(screen.getByLabelText("amountLabel"), { target: { value: "12" } });
  fireEvent.click(screen.getByRole("button", { name: "saveEntry" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("budgetSaveFailed");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.getByLabelText("descriptionLabel")).toHaveValue("Lunch");
  expect(screen.getByLabelText("amountLabel")).toHaveValue("12");
});

it("loads an entry into the edit form when its payload opens the dialog", async () => {
  const ledger = createLedger();
  render(<Harness ledger={ledger} payload={entry} triggerLabel="Edit expense" />);
  fireEvent.click(screen.getByRole("button", { name: "Edit expense" }));

  expect(await screen.findByRole("heading", { name: "editEntry" })).toBeInTheDocument();
  expect(screen.getByLabelText("descriptionLabel")).toHaveValue(entry.description);
  expect(screen.getByLabelText("amountLabel")).toHaveValue("25");

  fireEvent.change(screen.getByLabelText("amountLabel"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("button", { name: "saveEntry" }));

  await waitFor(() => expect(ledger.saveEntry).toHaveBeenCalledWith({ ...entry, amount: 30, day: null }));
});

it.each([
  ["pt-BR", 1234.56, "1234,56", 1234.56],
  ["en-US", 1234.56, "1234.56", 1234.56],
  // Older amounts with more than two decimals are rounded.
  ["pt-BR", 1.234, "1,23", 1.23],
  ["en-US", 1.234, "1.23", 1.23],
])("edits a stored %s amount of %s as %s", async (locale, amount, shown, saved) => {
  intl.locale = locale;
  const storedEntry = { ...entry, amount };
  const ledger = createLedger();
  render(<Harness ledger={ledger} payload={storedEntry} triggerLabel="Edit expense" />);
  fireEvent.click(screen.getByRole("button", { name: "Edit expense" }));

  expect(await screen.findByRole("heading", { name: "editEntry" })).toBeInTheDocument();
  expect(screen.getByLabelText("amountLabel")).toHaveValue(shown);
  fireEvent.click(screen.getByRole("button", { name: "saveEntry" }));

  await waitFor(() =>
    expect(ledger.saveEntry).toHaveBeenCalledWith({ ...storedEntry, amount: saved, day: null })
  );
});

it("moves an expense from a day to the whole trip and back to a day", async () => {
  const ledger = createLedger();
  render(<Harness ledger={ledger} payload={{ ...entry, day: "2026-12-07" }} triggerLabel="Edit expense" />);
  for (const [option, day] of [
    ["wholeTrip", null],
    ["2026-12-08", "2026-12-08"],
  ] as const) {
    fireEvent.click(screen.getByRole("button", { name: "Edit expense" }));
    expect(await screen.findByRole("combobox", { name: "day" })).toHaveTextContent("2026-12-07");
    fireEvent.click(screen.getByRole("combobox", { name: "day" }));
    fireEvent.keyDown(await screen.findByRole("option", { name: option }), { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "saveEntry" }));
    await waitFor(() => expect(ledger.saveEntry).toHaveBeenLastCalledWith({ ...entry, day }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  }
});

it("keeps a day that is no longer in the trip when another field changes", async () => {
  const ledger = createLedger();
  const outside = { ...entry, day: "2026-12-20" };
  render(<Harness ledger={ledger} payload={outside} triggerLabel="Edit expense" />);
  fireEvent.click(screen.getByRole("button", { name: "Edit expense" }));
  expect(await screen.findByRole("combobox", { name: "day" })).toHaveTextContent("2026-12-20");
  fireEvent.change(screen.getByLabelText("amountLabel"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("button", { name: "saveEntry" }));
  await waitFor(() => expect(ledger.saveEntry).toHaveBeenCalledWith({ ...outside, amount: 30 }));
});

it("offers no delete action for a new expense", () => {
  render(<Harness ledger={createLedger()} />);
  fireEvent.click(screen.getByRole("button", { name: "Add expense" }));
  expect(screen.queryByRole("button", { name: "deleteAction" })).not.toBeInTheDocument();
});

it.each([true, false])("confirms before deleting an expense (deleted: %s)", async (deleted) => {
  const ledger = createLedger({ removeEntry: () => Promise.resolve(deleted) });
  render(<Harness ledger={ledger} payload={entry} triggerLabel="Edit expense" />);
  fireEvent.click(screen.getByRole("button", { name: "Edit expense" }));
  fireEvent.click(await screen.findByRole("button", { name: "deleteAction" }));
  expect(ledger.removeEntry).not.toHaveBeenCalled();

  const confirmation = within(await screen.findByRole("alertdialog"));
  fireEvent.click(confirmation.getByRole("button", { name: "deleteAction" }));
  await waitFor(() => expect(ledger.removeEntry).toHaveBeenCalledWith(entry.id));
  if (deleted) await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  else expect(await confirmation.findByRole("alert")).toHaveTextContent("budgetDeleteFailed");
});
