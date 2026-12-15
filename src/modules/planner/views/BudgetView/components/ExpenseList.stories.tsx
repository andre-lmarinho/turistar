import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useEffect } from "react";
import { expect, within } from "storybook/test";
import type { DayPlan } from "@/features/activity/types";
import { entriesByCategory, longDescriptionEntry } from "@/features/budget/fixtures/budget.fixtures";
import { expenseDialogHandle } from "./ExpenseDialog";
import { ExpenseList } from "./ExpenseList";

const meta = {
  title: "App/Planner/Budget/ExpenseList",
  component: ExpenseList,
  args: {
    days: [] as DayPlan[],
    entries: entriesByCategory,
    disabled: false,
    loadStatus: "ready",
    onRetry: () => {},
  },
  decorators: [
    (Story) => {
      useEffect(() => () => expenseDialogHandle.close(), []);
      return <Story />;
    },
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof ExpenseList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { args: { entries: [] } };

export const LoadError: Story = {
  args: { entries: [], disabled: true, loadStatus: "error-empty" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("alert")).toHaveTextContent("Could not load expenses. Please try again.");
    await expect(canvas.getByRole("button", { name: "Retry" })).toBeEnabled();
  },
};

export const LoadErrorWithStaleExpenses: Story = {
  args: { loadStatus: "error-stale" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("status")).toHaveTextContent("Expenses may be out of date. Try reloading.");
    await expect(canvas.getByRole("button", { name: "Retry" })).toBeEnabled();
    await expect(canvas.getAllByRole("listitem")).toHaveLength(6);
  },
};

export const OneExpense: Story = {
  args: { entries: [entriesByCategory[0]] },
};

export const OnePerCategory: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole("listitem")).toHaveLength(6);
  },
};

export const LongDescription: Story = {
  args: { entries: [longDescriptionEntry] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(longDescriptionEntry.description)).toHaveClass(
      "wrap-anywhere"
    );
  },
};

export const ActionsDisabled: Story = {
  args: { entries: [entriesByCategory[0]], disabled: true },
  play: async ({ canvasElement }) => {
    const expense = within(canvasElement).getByRole("button", { name: /Sample transport/ });
    await expect(expense).toBeDisabled();
    await expect(getComputedStyle(expense).cursor).toBe("not-allowed");
  },
};

export const ManyRows: Story = {
  args: {
    entries: Array.from({ length: 18 }, (_, index) => ({
      ...entriesByCategory[index % entriesByCategory.length],
      id: `many-${index}`,
      description: `${entriesByCategory[index % entriesByCategory.length].description} ${index + 1}`,
    })),
  },
  render: (args) => (
    <div className="max-h-96 overflow-y-auto rounded-xl">
      <ExpenseList {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole("listitem")).toHaveLength(18);
  },
};
