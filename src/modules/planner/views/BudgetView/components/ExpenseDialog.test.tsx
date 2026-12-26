import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, expect, it, vi } from "vitest";

import type { Entry } from "@/features/budget/types";
import en from "@/i18n/locales/en.json";
import { toast } from "@/ui/components/overlays";

import { ExpenseDialog, ExpenseDialogTrigger, expenseDialogHandle } from "./ExpenseDialog";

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
  cleanup();
  act(() => expenseDialogHandle.close());
});

it("opens a blank form, validates required fields, and does not save invalid values", async () => {
  const ledger = createLedger();
  render(<Harness ledger={ledger} />);
  fireEvent.click(screen.getByRole("button", { name: "Add expense" }));

  expect(screen.getByRole("heading", { name: "Add expense" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Save entry" }));

  await waitFor(() => expect(screen.getByText("Enter an expense description.")).toBeInTheDocument());
  expect(screen.getByText("Enter a valid amount greater than zero.")).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Free" } });
  fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "0" } });
  fireEvent.click(screen.getByRole("button", { name: "Save entry" }));

  await waitFor(() => expect(screen.queryByText("Enter an expense description.")).not.toBeInTheDocument());
  expect(screen.getByText("Enter a valid amount greater than zero.")).toBeInTheDocument();
  expect(ledger.saveEntry).not.toHaveBeenCalled();
});

it("trims the description, parses the amount, and closes after a successful save", async () => {
  const ledger = createLedger();
  render(<Harness ledger={ledger} />);
  fireEvent.click(screen.getByRole("button", { name: "Add expense" }));

  fireEvent.change(screen.getByLabelText("Description"), { target: { value: "  Lunch  " } });
  fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "12.50" } });
  fireEvent.click(screen.getByRole("combobox", { name: "Category" }));
  fireEvent.keyDown(await screen.findByRole("option", { name: "Food" }), { key: "Enter" });
  fireEvent.click(screen.getByRole("button", { name: "Save entry" }));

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
  const toastError = vi.spyOn(toast, "error");
  const ledger = createLedger({ saveEntry: () => Promise.resolve(false) });
  render(<Harness ledger={ledger} />);
  fireEvent.click(screen.getByRole("button", { name: "Add expense" }));

  fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Lunch" } });
  fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "12" } });
  fireEvent.click(screen.getByRole("button", { name: "Save entry" }));

  await waitFor(() =>
    expect(toastError).toHaveBeenCalledWith("Could not save the expense. Please try again.")
  );
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.getByLabelText("Description")).toHaveValue("Lunch");
  expect(screen.getByLabelText("Amount")).toHaveValue("12");
});

it("loads an entry into the edit form when its payload opens the dialog", async () => {
  const ledger = createLedger();
  render(<Harness ledger={ledger} payload={entry} triggerLabel="Edit expense" />);
  fireEvent.click(screen.getByRole("button", { name: "Edit expense" }));

  expect(await screen.findByRole("heading", { name: "Edit entry" })).toBeInTheDocument();
  expect(screen.getByLabelText("Description")).toHaveValue(entry.description);
  expect(screen.getByLabelText("Amount")).toHaveValue("25");

  fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("button", { name: "Save entry" }));

  await waitFor(() => expect(ledger.saveEntry).toHaveBeenCalledWith({ ...entry, amount: 30, day: null }));
});

it.each([
  ["pt-BR", 12.5, "12,5"],
  ["pt-BR", 1234.56, "1234,56"],
  ["en", 12.5, "12.5"],
  ["en", 1234.56, "1234.56"],
] as const)("saves an untouched %s amount of %s without changing it", async (locale, amount, shown) => {
  const storedEntry = { ...entry, amount };
  const ledger = createLedger();
  render(
    <NextIntlClientProvider locale={locale} messages={en}>
      <Harness ledger={ledger} payload={storedEntry} triggerLabel="Edit expense" />
    </NextIntlClientProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: "Edit expense" }));

  expect(await screen.findByRole("heading", { name: "Edit entry" })).toBeInTheDocument();
  expect(screen.getByLabelText("Amount")).toHaveValue(shown);
  fireEvent.click(screen.getByRole("button", { name: "Save entry" }));

  await waitFor(() => expect(ledger.saveEntry).toHaveBeenCalledWith({ ...storedEntry, day: null }));
});

it("moves an expense from a day to the whole trip and back to a day", async () => {
  const ledger = createLedger();
  render(<Harness ledger={ledger} payload={{ ...entry, day: "2026-12-07" }} triggerLabel="Edit expense" />);
  for (const [option, day] of [
    ["Whole trip", null],
    ["Tue, Dec 08", "2026-12-08"],
  ] as const) {
    fireEvent.click(screen.getByRole("button", { name: "Edit expense" }));
    expect(await screen.findByRole("combobox", { name: "Day" })).toHaveTextContent("Mon, Dec 07");
    fireEvent.click(screen.getByRole("combobox", { name: "Day" }));
    fireEvent.keyDown(await screen.findByRole("option", { name: option }), { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "Save entry" }));
    await waitFor(() => expect(ledger.saveEntry).toHaveBeenLastCalledWith({ ...entry, day }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  }
});

it("keeps a day that is no longer in the trip when another field changes", async () => {
  const ledger = createLedger();
  const outside = { ...entry, day: "2026-12-20" };
  render(<Harness ledger={ledger} payload={outside} triggerLabel="Edit expense" />);
  fireEvent.click(screen.getByRole("button", { name: "Edit expense" }));
  expect(await screen.findByRole("combobox", { name: "Day" })).toHaveTextContent("Sun, Dec 20");
  fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("button", { name: "Save entry" }));
  await waitFor(() => expect(ledger.saveEntry).toHaveBeenCalledWith({ ...outside, amount: 30 }));
});

it("offers no delete action for a new expense", () => {
  render(<Harness ledger={createLedger()} />);
  fireEvent.click(screen.getByRole("button", { name: "Add expense" }));
  expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
});

it.each([true, false])("confirms before deleting an expense (deleted: %s)", async (deleted) => {
  const ledger = createLedger({ removeEntry: () => Promise.resolve(deleted) });
  render(<Harness ledger={ledger} payload={entry} triggerLabel="Edit expense" />);
  fireEvent.click(screen.getByRole("button", { name: "Edit expense" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
  expect(ledger.removeEntry).not.toHaveBeenCalled();

  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(ledger.removeEntry).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  const confirmation = within(await screen.findByRole("alertdialog"));
  fireEvent.click(confirmation.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(ledger.removeEntry).toHaveBeenCalledWith(entry.id));
  if (deleted) await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  else
    expect(await confirmation.findByRole("alert")).toHaveTextContent(
      "Could not delete the expense. Please try again."
    );
});
