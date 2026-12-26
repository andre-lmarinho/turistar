import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { CategoryBreakdown } from "./CategoryBreakdown";

it("shows categories in descending spend order with accessible usage", () => {
  render(
    <CategoryBreakdown
      totals={{ transport: 20, lodging: 0, food: 30, activities: 50, shopping: 0, documents: 0 }}
      total={100}
    />
  );

  expect(
    screen
      .getAllByRole("progressbar")
      .map((bar) => [bar.getAttribute("aria-label"), bar.getAttribute("aria-valuenow")])
  ).toEqual([
    ["Tours & Activities", "50"],
    ["Food", "30"],
    ["Transportation", "20"],
    ["Lodging", "0"],
    ["Shopping & Extras", "0"],
    ["Documents & Fees", "0"],
  ]);
});

it("shows empty category bars when there is no spend", () => {
  render(
    <CategoryBreakdown
      totals={{ transport: 0, lodging: 0, food: 0, activities: 0, shopping: 0, documents: 0 }}
      total={0}
    />
  );

  expect(screen.getAllByRole("progressbar")).toHaveLength(6);
  expect(screen.getAllByRole("progressbar").every((bar) => bar.getAttribute("aria-valuenow") === "0")).toBe(
    true
  );
});
