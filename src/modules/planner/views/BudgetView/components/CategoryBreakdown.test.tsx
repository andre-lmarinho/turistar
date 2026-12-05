import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { CategoryBreakdown } from "./CategoryBreakdown";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useFormatter: () => ({
    number: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat("en-US", options).format(value),
  }),
}));

it("shows categories in descending spend order with accessible usage", () => {
  render(
    <CategoryBreakdown
      totals={{ transport: 20, lodging: 0, food: 30, activities: 50, shopping: 0, documents: 0 }}
      total={100}
    />
  );

  expect(screen.getAllByRole("progressbar").map((bar) => bar.getAttribute("aria-label"))).toEqual([
    "categoryActivities usage 50%",
    "categoryFood usage 30%",
    "categoryTransport usage 20%",
    "categoryLodging usage 0%",
    "categoryShopping usage 0%",
    "categoryDocuments usage 0%",
  ]);
});

it("shows empty category bars when there is no spend", () => {
  render(
    <CategoryBreakdown
      totals={{ transport: 0, lodging: 0, food: 0, activities: 0, shopping: 0, documents: 0 }}
      total={0}
    />
  );

  expect(screen.queryByText("noExpensesYet")).not.toBeInTheDocument();
  expect(screen.getAllByRole("progressbar")).toHaveLength(6);
  expect(screen.getAllByRole("progressbar").every((bar) => bar.getAttribute("aria-valuenow") === "0")).toBe(
    true
  );
});
