import { expect, type Page, test } from "@playwright/test";

import type { CategoryKey } from "@/features/budget/types";

import { goToPlannerPage, openPlannerMode } from "./helpers/plannerUi";

type NewExpense = {
  description: string;
  category?: CategoryKey;
  amount: string;
};

const uniqueDescription = (label: string) =>
  `${label} ${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const categoriesRegion = (page: Page) => page.getByRole("region", { name: "Categories", exact: true });
const totalAmount = (page: Page) => page.getByText(/^Trip total: \$/);
const expenseDialog = (page: Page) => page.getByRole("dialog", { name: /add expense|edit/i });
const deleteDialog = (page: Page) => page.getByRole("alertdialog", { name: "Delete entry" });

const expensesRegion = (page: Page) => page.getByRole("region", { name: "Expenses", exact: true });
const rowFor = (page: Page, description: string) =>
  expensesRegion(page).getByRole("listitem").filter({ hasText: description });

async function readTotal(page: Page): Promise<number> {
  const label = await totalAmount(page).textContent();
  return Number(label?.replace(/[^0-9.]/g, "") ?? NaN);
}

async function openAddExpenseDialog(page: Page) {
  await page.getByRole("button", { name: /add expense/i }).click();
  await expect(expenseDialog(page)).toBeVisible();
}

async function fillExpenseForm(page: Page, { description, category, amount }: NewExpense) {
  const form = expenseDialog(page);
  await form.getByRole("textbox", { name: /description/i }).fill(description);
  if (category) {
    const labels: Record<CategoryKey, string> = {
      transport: "Transportation",
      lodging: "Lodging",
      food: "Food",
      activities: "Tours & Activities",
      shopping: "Shopping & Extras",
      documents: "Documents & Fees",
    };
    await form.getByRole("combobox", { name: /category/i }).click();
    await page.getByRole("option", { name: labels[category], exact: true }).click();
  }
  await form.getByRole("textbox", { name: /amount/i }).fill(amount);
}

async function saveExpenseForm(page: Page) {
  await expenseDialog(page).getByRole("button", { name: /save/i }).click();
}

async function addExpense(page: Page, expense: NewExpense) {
  await openAddExpenseDialog(page);
  await fillExpenseForm(page, expense);
  await saveExpenseForm(page);
  await expect(expenseDialog(page)).toBeHidden();
  await expect(rowFor(page, expense.description)).toBeVisible();
}

async function requestDelete(page: Page, description: string) {
  await rowFor(page, description).getByRole("button").click();
  await expenseDialog(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(deleteDialog(page)).toBeVisible();
}

async function deleteExpense(page: Page, description: string) {
  const row = rowFor(page, description);
  await requestDelete(page, description);
  await deleteDialog(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(row).toBeHidden();
}

test.describe("Budget Management", () => {
  test.beforeEach(async ({ page }) => {
    await goToPlannerPage(page);
    await openPlannerMode(page, "budget");
  });

  test.describe("summary", () => {
    test("shows the trip total with heading and amount", async ({ page }) => {
      await expect(page.getByRole("heading", { name: "Trip total" })).toBeVisible();
      await expect(totalAmount(page)).toBeVisible();
    });
  });

  test.describe("create", () => {
    test("opens the add expense dialog from the header", async ({ page }) => {
      await openAddExpenseDialog(page);
      await expect(expenseDialog(page).getByRole("heading", { name: /add expense/i })).toBeVisible();
      await expect(expenseDialog(page).getByRole("textbox", { name: /description/i })).toBeVisible();
      await expect(expenseDialog(page).getByRole("textbox", { name: /amount/i })).toBeVisible();
    });

    test("adds an expense to the list and updates the total", async ({ page }) => {
      const description = uniqueDescription("Hotel");
      const before = await readTotal(page);

      await addExpense(page, { description, category: "lodging", amount: "200" });

      await expect(rowFor(page, description)).toContainText("200.00");
      await expect.poll(() => readTotal(page)).toBeCloseTo(before + 200, 2);
    });

    test("groups an expense under the selected day", async ({ page }) => {
      const description = uniqueDescription("Lunch");
      await openAddExpenseDialog(page);
      await fillExpenseForm(page, { description, category: "food", amount: "12" });
      await expenseDialog(page).getByRole("combobox", { name: "Day" }).click();
      // The category list can still be closing, so look only in the list of days.
      const day = page.getByRole("listbox", { name: "Day" }).getByRole("option").nth(1);
      const dayLabel = (await day.textContent()) ?? "";
      await day.click();
      await saveExpenseForm(page);

      await expect(
        expensesRegion(page).getByRole("list", { name: dayLabel, exact: true }).getByText(description)
      ).toBeVisible();
    });

    test("adds the category to the breakdown", async ({ page }) => {
      await addExpense(page, {
        description: uniqueDescription("Museum"),
        category: "activities",
        amount: "45",
      });

      const bar = categoriesRegion(page).getByRole("progressbar", { name: /activities/i });
      await expect(bar).toBeVisible();
      await expect.poll(async () => Number(await bar.getAttribute("aria-valuenow"))).toBeGreaterThan(0);
    });

    test("shows validation errors and keeps the dialog open when submitting empty", async ({ page }) => {
      await openAddExpenseDialog(page);
      await saveExpenseForm(page);

      await expect(expenseDialog(page)).toBeVisible();
      await expect(expenseDialog(page).getByRole("alert").first()).toBeVisible();
    });

    test("rejects a zero amount without saving", async ({ page }) => {
      const description = uniqueDescription("Free");
      await openAddExpenseDialog(page);
      await fillExpenseForm(page, { description, amount: "0" });
      await saveExpenseForm(page);

      await expect(expenseDialog(page).getByRole("alert").first()).toBeVisible();
      await expect(rowFor(page, description)).toBeHidden();
    });

    test("keeps the dialog and entered values when the save fails", async ({ page }) => {
      const description = uniqueDescription("Failing");
      await page.route(/createEntry/, (route) => route.abort());

      await openAddExpenseDialog(page);
      await fillExpenseForm(page, { description, amount: "12" });
      await saveExpenseForm(page);

      await expect(page.getByRole("region", { name: "Notifications" })).toContainText(/could not save/i);
      await expect(expenseDialog(page)).toBeVisible();
      await expect(expenseDialog(page).getByRole("textbox", { name: /description/i })).toHaveValue(
        description
      );
      await expect(expenseDialog(page).getByRole("textbox", { name: /amount/i })).toHaveValue("12");
      await expect(rowFor(page, description)).toBeHidden();
    });
  });

  test.describe("edit", () => {
    test("edits an expense amount from its row and updates the total", async ({ page }) => {
      const description = uniqueDescription("Taxi");
      await addExpense(page, { description, category: "transport", amount: "30" });
      const before = await readTotal(page);

      await rowFor(page, description).getByRole("button").click();
      await expect(expenseDialog(page).getByRole("heading", { name: /edit/i })).toBeVisible();
      await expect(expenseDialog(page).getByRole("textbox", { name: /description/i })).toHaveValue(
        description
      );

      await expenseDialog(page)
        .getByRole("textbox", { name: /amount/i })
        .fill("50");
      await saveExpenseForm(page);

      await expect(expenseDialog(page)).toBeHidden();
      await expect(rowFor(page, description)).toContainText("50.00");
      await expect.poll(() => readTotal(page)).toBeCloseTo(before + 20, 2);
    });
  });

  test.describe("delete", () => {
    test("deletes an expense after confirmation and updates the total", async ({ page }) => {
      const description = uniqueDescription("Parking");
      await addExpense(page, { description, category: "transport", amount: "15" });
      const before = await readTotal(page);

      await deleteExpense(page, description);

      await expect.poll(() => readTotal(page)).toBeCloseTo(before - 15, 2);
    });

    test("keeps the expense when deletion is cancelled", async ({ page }) => {
      const description = uniqueDescription("Keep me");
      await addExpense(page, { description, category: "food", amount: "9" });

      await requestDelete(page, description);
      await deleteDialog(page).getByRole("button", { name: "Cancel", exact: true }).click();

      await expect(deleteDialog(page)).toBeHidden();
      await expenseDialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
      await expect(rowFor(page, description)).toBeVisible();
    });
  });

  test.describe("persistence", () => {
    test("keeps the expense after a page reload", async ({ page }) => {
      const description = uniqueDescription("Persist");
      await addExpense(page, { description, category: "food", amount: "18" });

      await page.reload();
      await openPlannerMode(page, "budget");

      await expect(rowFor(page, description)).toContainText("18.00");
    });

    test("keeps the expense after switching views and coming back", async ({ page }) => {
      const description = uniqueDescription("Switch");
      await addExpense(page, { description, category: "shopping", amount: "27" });

      await openPlannerMode(page, "planner");
      await openPlannerMode(page, "budget");

      await expect(rowFor(page, description)).toBeVisible();
    });
  });
});
