import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fireEvent } from "@testing-library/react";
import type { ComponentProps } from "react";
import { expect, screen, userEvent, within } from "storybook/test";
import type { Entry } from "@/features/budget/types";
import { daysWithBudget, entriesByCategory } from "@/modules/planner/views/BudgetView/stories.fixtures";

import { BudgetView } from "./BudgetView";

type LoadMode = "ready" | "error-once";
type StoryArgs = ComponentProps<typeof BudgetView> & {
  loadMode?: LoadMode;
  failCreate?: boolean;
};

function budgetHandlers({ loadMode = "ready", failCreate = false, initialEntries }: StoryArgs) {
  let entries = initialEntries ?? [];
  let loadCalls = 0;
  return {
    "viewer.budget.get": () => {
      loadCalls += 1;
      if (loadMode === "error-once" && loadCalls === 1) throw new Error("Storybook simulated load failure.");
      return { budget: 0, entries };
    },
    "viewer.budget.createEntry": ({ payload }: { payload: Omit<Entry, "id"> }) => {
      if (failCreate) throw new Error("Storybook simulated create failure.");
      const id = `storybook-${Date.now()}`;
      entries = [...entries, { ...payload, id }];
      return id;
    },
    "viewer.budget.updateEntry": ({ entry }: { entry: Entry }) => {
      entries = entries.map((current) => (current.id === entry.id ? entry : current));
      return null;
    },
    "viewer.budget.deleteEntry": ({ entryId }: { entryId: string }) => {
      entries = entries.filter((entry) => entry.id !== entryId);
      return null;
    },
  };
}

const meta = {
  title: "App/Planner/BudgetView",
  component: BudgetView,
  parameters: { docs: { story: { inline: false, height: "46rem" } }, trpc: budgetHandlers },
  args: {
    planId: "storybook-budget",
    days: daysWithBudget,
    initialEntries: entriesByCategory,
    loadMode: "ready",
    failCreate: false,
  },
  render: ({ days, initialEntries, active = true }) => (
    <div className="h-168 overflow-hidden rounded-xl border">
      <BudgetView planId="storybook-budget" days={days} initialEntries={initialEntries} active={active} />
    </div>
  ),
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

async function openCreateDialog(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Add expense" }));
  return within(document.body).findByRole("dialog", { name: "Add expense" });
}

export const Default: Story = {};

export const OnlyActivityCosts: Story = {
  args: { initialEntries: [] },
};

export const NoExpenses: Story = {
  args: { days: [], initialEntries: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("No expenses yet")).toBeVisible();
  },
};

export const LoadError: Story = {
  args: { loadMode: "error-once", initialEntries: undefined },
  play: async ({ canvasElement }) => {
    const expenses = within(within(canvasElement).getByRole("region", { name: "Expenses" }));
    await expect(expenses.findByRole("alert")).resolves.toHaveTextContent(
      "Could not load expenses. Please try again."
    );
    await expect(expenses.getByRole("button", { name: "Retry" })).toBeEnabled();
  },
};

export const LoadErrorWithStaleExpenses: Story = {
  args: { loadMode: "error-once", initialEntries: entriesByCategory },
  play: async ({ canvasElement }) => {
    const expenses = within(within(canvasElement).getByRole("region", { name: "Expenses" }));
    await expect(expenses.findByRole("status")).resolves.toHaveTextContent(
      "Expenses may be out of date. Try reloading."
    );
    await expect(expenses.getByRole("button", { name: "Retry" })).toBeEnabled();
    // 6 expenses and 3 activities with a budget.
    await expect(expenses.getAllByRole("listitem")).toHaveLength(9);
  },
};

export const SaveFailure: Story = {
  args: { failCreate: true },
  play: async ({ canvasElement }) => {
    const dialog = within(await openCreateDialog(canvasElement));
    fireEvent.change(dialog.getByRole("textbox", { name: "Description" }), {
      target: { value: "Coffee" },
    });
    fireEvent.change(dialog.getByRole("textbox", { name: "Amount" }), { target: { value: "4.50" } });
    await userEvent.click(dialog.getByRole("button", { name: "Save entry" }));
    await screen.findByText("Could not save the expense. Please try again.");
  },
};

export const Inactive: Story = {
  args: { active: false },
};
