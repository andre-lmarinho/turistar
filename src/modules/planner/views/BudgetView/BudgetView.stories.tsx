import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { expect, within } from "storybook/test";
import type { Entry, EntryInput } from "@/features/budget/types";
import { daysWithBudget, entriesByCategory } from "@/modules/planner/views/BudgetView/stories.fixtures";

import { BudgetView } from "./BudgetView";

type StoryArgs = ComponentProps<typeof BudgetView> & { failLoad?: boolean };

function budgetHandlers({ failLoad = false, initialEntries }: StoryArgs) {
  let entries = initialEntries;
  return {
    "viewer.budget.entries": () => {
      if (failLoad) throw new Error("Storybook simulated load failure.");
      return entries;
    },
    "viewer.budget.createEntry": ({ entry }: { entry: EntryInput }) => {
      const id = `storybook-${Date.now()}`;
      entries = [...entries, { ...entry, id }];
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
    loadedAt: "2026-09-10T12:00:00.000Z",
    active: true,
    hasPendingChanges: false,
  },
  render: ({ failLoad: _failLoad, ...props }) => (
    <div className="h-168 overflow-hidden rounded-xl border">
      <BudgetView {...props} />
    </div>
  ),
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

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

export const LoadErrorWithStaleExpenses: Story = {
  args: { failLoad: true },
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

export const Inactive: Story = {
  args: { active: false },
};
