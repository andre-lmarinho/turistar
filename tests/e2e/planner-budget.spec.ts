import { expect, type Page, test } from "@playwright/test";

import { goToPlannerPage, openPlannerMode } from "./helpers/plannerUi";

const expensesRegion = (page: Page) => page.getByRole("region", { name: "Expenses", exact: true });
const expenseDialog = (page: Page) => page.getByRole("dialog");

async function openAddExpenseDialog(page: Page) {
  await page.getByRole("button", { name: /add expense/i }).click();
  await expect(expenseDialog(page)).toBeVisible();
}

test.describe("Budget Management", () => {
  test.beforeEach(async ({ page }) => {
    await goToPlannerPage(page);
    await openPlannerMode(page, "budget");
  });

  test("displays budget summary section", async ({ page }) => {
    const summary = page.getByRole("region", { name: /total spent/i });
    await expect(summary).toBeVisible();
    await expect(summary.getByRole("heading", { name: /total spent/i })).toBeVisible();
    await expect(summary.getByRole("img", { name: /total spent/i })).toBeVisible();
  });

  test("opens the add expense dialog from the header", async ({ page }) => {
    await openAddExpenseDialog(page);
    await expect(expenseDialog(page).getByRole("textbox", { name: /description/i })).toBeVisible();
    await expect(expenseDialog(page).getByRole("textbox", { name: /amount/i })).toBeVisible();
  });

  test("shows validation errors and keeps the dialog open on empty submit", async ({ page }) => {
    await openAddExpenseDialog(page);

    await expenseDialog(page).getByRole("button", { name: /save/i }).click();

    await expect(expenseDialog(page)).toBeVisible();
    await expect(expenseDialog(page).getByRole("textbox", { name: /description/i })).toBeFocused();
  });

  test("adds a new expense to the list", async ({ page }) => {
    // Unique description avoids collision with data from previous runs.
    const description = `Hotel ${Date.now()}`;

    await openAddExpenseDialog(page);

    const dialog = expenseDialog(page);
    await dialog.getByRole("textbox", { name: /description/i }).fill(description);
    await dialog.getByRole("combobox", { name: /category/i }).selectOption("lodging");
    await dialog.getByRole("textbox", { name: /amount/i }).fill("200");
    await dialog.getByRole("button", { name: /save/i }).click();

    await expect(dialog).toBeHidden();

    const row = expensesRegion(page).getByRole("button", { name: description });
    await expect(row).toBeVisible();
    await expect(expensesRegion(page).getByText("200.00")).toBeVisible();
  });
});
