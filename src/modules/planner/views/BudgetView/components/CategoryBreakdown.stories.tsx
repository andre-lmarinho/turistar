import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import {
  allCategoriesBreakdown,
  dominantCategoryBreakdown,
  emptyBreakdown,
  highValueActivitiesBreakdown,
  mixedCategoryBreakdown,
} from "../stories.fixtures";
import { CategoryBreakdown } from "./CategoryBreakdown";

const meta = {
  title: "App/Planner/Budget/CategoryBreakdown",
  component: CategoryBreakdown,
} satisfies Meta<typeof CategoryBreakdown>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  args: { ...emptyBreakdown },
  play: async ({ canvasElement }) => {
    const bars = within(canvasElement).getAllByRole("progressbar");
    await expect(bars).toHaveLength(6);
    for (const bar of bars) await expect(bar).toHaveAttribute("aria-valuenow", "0");
  },
};

export const DominantCategory: Story = {
  args: { ...dominantCategoryBreakdown },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bars = canvas.getAllByRole("progressbar");
    await expect(bars[0]).toHaveAccessibleName("Transportation");
    await expect(bars[0]).toHaveAttribute("aria-valuenow", "99");
    await expect(bars[1]).toHaveAccessibleName("Food");
    await expect(bars[1]).toHaveAttribute("aria-valuenow", "1");
  },
};

export const AllCategories: Story = {
  args: { ...allCategoriesBreakdown },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole("progressbar")).toHaveLength(6);
    for (const label of [
      "Transportation",
      "Lodging",
      "Food",
      "Tours & Activities",
      "Shopping & Extras",
      "Documents & Fees",
    ]) {
      await expect(within(canvasElement).getByRole("progressbar", { name: new RegExp(label) })).toBeVisible();
    }
  },
};

export const MixedZeroAndNonZero: Story = {
  args: { ...mixedCategoryBreakdown },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const [name, percent] of [
      ["Food", "69"],
      ["Transportation", "31"],
      ["Lodging", "0"],
    ]) {
      await expect(canvas.getByRole("progressbar", { name })).toHaveAttribute("aria-valuenow", percent);
    }
  },
};

export const HighValueLongCategoryName: Story = {
  args: { ...highValueActivitiesBreakdown },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("progressbar", { name: "Tours & Activities" })
    ).toBeVisible();
    await expect(within(canvasElement).getByText("Tours & Activities")).toHaveClass("wrap-anywhere");
  },
};
