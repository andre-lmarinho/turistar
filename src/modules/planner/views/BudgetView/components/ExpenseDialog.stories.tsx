import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fireEvent } from "@testing-library/react";
import type { ComponentProps } from "react";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";

import type { Entry } from "@/features/budget/types";
import { daysWithBudget, entriesByCategory } from "@/modules/planner/views/BudgetView/stories.fixtures";
import { Button } from "@/ui/components/button";

import { ExpenseDialog, ExpenseDialogTrigger, expenseDialogHandle } from "./ExpenseDialog";
import { ExpenseList } from "./ExpenseList";

type StoryArgs = ComponentProps<typeof ExpenseDialog> & {
  initialEntry?: Entry;
  saveResult?: boolean;
};

const meta = {
  title: "App/Planner/ExpenseDialog",
  component: ExpenseDialog,
  parameters: { docs: { story: { inline: false, height: "36rem" } } },
  args: {
    days: daysWithBudget,
    ledger: {
      saveEntry: async () => true,
      removeEntry: async () => true,
      isBusy: false,
    },
    saveResult: true,
  },
  beforeEach: () => () => expenseDialogHandle.close(),
  render: ({ initialEntry, saveResult = true, ledger, days }) => (
    <div className="flex min-h-96 items-start justify-center pt-6">
      {initialEntry ? (
        <ExpenseList
          days={[]}
          entries={[initialEntry]}
          disabled={false}
          isStale={false}
          isFetching={false}
          onRetry={() => {}}
        />
      ) : (
        <ExpenseDialogTrigger render={<Button />}>Add expense</ExpenseDialogTrigger>
      )}
      <ExpenseDialog
        days={days}
        ledger={{
          ...ledger,
          saveEntry: async (...args) => (await ledger.saveEntry(...args)) && saveResult,
        }}
      />
    </div>
  ),
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

async function openDialog(canvasElement: HTMLElement, name: string | RegExp = "Add expense") {
  await userEvent.click(within(canvasElement).getByRole("button", { name }));
  const dialog = await within(document.body).findByRole("dialog");
  // The dialog fades in, so its content is not visible on the first frame.
  await waitFor(() => expect(dialog).toBeVisible());
  return dialog;
}

export const Create: Story = {
  play: async ({ canvasElement }) => {
    const dialog = within(await openDialog(canvasElement));
    await expect(dialog.getByRole("heading", { name: "Add expense" })).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: "Description" })).toHaveValue("");
    await expect(dialog.getByRole("textbox", { name: "Amount" })).toHaveValue("");
  },
};

export const Edit: Story = {
  args: { initialEntry: entriesByCategory[0] },
  play: async ({ canvasElement }) => {
    const dialog = within(await openDialog(canvasElement, /Sample transport/));
    await expect(dialog.getByRole("heading", { name: "Edit entry" })).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: "Description" })).toHaveValue("Sample transport");
    await expect(dialog.getByRole("combobox", { name: "Category" })).toHaveTextContent("Transportation");
    await expect(dialog.getByRole("textbox", { name: "Amount" })).toHaveValue("10.5");
  },
};

export const SubmitEmpty: Story = {
  play: async ({ canvasElement }) => {
    const dialog = within(await openDialog(canvasElement));
    await userEvent.click(dialog.getByRole("button", { name: "Save entry" }));
    await expect(dialog.getAllByRole("alert")).toHaveLength(2);
  },
};

export const LedgerBusy: Story = {
  args: { ledger: { saveEntry: async () => true, removeEntry: async () => true, isBusy: true } },
  play: async ({ canvasElement }) => {
    const dialog = within(await openDialog(canvasElement));
    await expect(dialog.getByRole("textbox", { name: "Description" })).toHaveAttribute("readonly");
    await expect(dialog.getByRole("combobox", { name: "Category" })).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Save entry" })).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Save entry" })).toHaveAttribute("aria-busy", "true");
    await expect(
      dialog.getByRole("button", { name: "Save entry" }).querySelector("span.animate-spin")
    ).toBeInTheDocument();
  },
};

export const SaveFailure: Story = {
  args: { saveResult: false },
  play: async ({ canvasElement }) => {
    const dialog = within(await openDialog(canvasElement));
    fireEvent.change(dialog.getByRole("textbox", { name: "Description" }), {
      target: { value: "Coffee" },
    });
    fireEvent.change(dialog.getByRole("textbox", { name: "Amount" }), { target: { value: "4.50" } });
    await userEvent.click(dialog.getByRole("button", { name: "Save entry" }));
    await screen.findByText("Could not save the expense. Please try again.");
  },
};
