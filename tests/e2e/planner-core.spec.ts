import { expect, test } from "@playwright/test";

import { goToPlannerPage, openPlannerDateSettings } from "./helpers/plannerUi";

test.describe("Planner Core", () => {
  test.beforeEach(async ({ page }) => {
    await goToPlannerPage(page);
  });

  test("loads planner page and displays days", async ({ page }) => {
    const days = page.getByRole("list", { name: /days/i });
    await expect(days.getByRole("listitem").first()).toBeVisible();
  });

  test("displays planner tab as active", async ({ page }) => {
    const plannerTab = page.getByRole("button", { name: "Itinerary", exact: true });
    await expect(plannerTab).toHaveAttribute("aria-pressed", "true");
  });

  test("shows map controls alongside the desktop itinerary", async ({ page }) => {
    await expect(page.getByRole("button", { name: /zoom in/i })).toBeVisible();
  });

  test("displays budget tab", async ({ page }) => {
    const budgetTab = page.getByRole("button", { name: /budget/i });
    await expect(budgetTab).toBeVisible();
  });

  test("displays share button", async ({ page }) => {
    const shareButton = page.getByRole("button", { name: /share planner/i });
    await expect(shareButton).toBeVisible();
  });

  test("displays the date picker in General", async ({ page }) => {
    const dateButton = await openPlannerDateSettings(page);
    await expect(dateButton).toBeVisible();
  });

  test("keeps drafts across sections and saves the description independently", async ({ page }) => {
    await openPlannerDateSettings(page);
    const dialog = page.getByRole("dialog", { name: "Trip settings" });
    const description = dialog.getByLabel("Description");
    const original = await description.inputValue();
    await description.fill("Walk the old city");
    const bounds = await dialog.boundingBox();
    await dialog.getByRole("button", { name: "Appearance" }).click();
    expect((await dialog.boundingBox())?.height).toEqual(bounds?.height);
    await dialog.getByRole("button", { name: "General" }).click();
    await expect(description).toHaveValue("Walk the old city");
    await page.keyboard.press("Escape");
    const discard = page.getByRole("alertdialog", { name: "Discard changes?" });
    await expect(discard).toBeVisible();
    await discard.getByRole("button", { name: "Cancel" }).click();
    await expect(discard).not.toBeVisible();
    await expect(description).toBeVisible();
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog.getByRole("status")).toHaveText("Changes saved.");
    await page.reload();
    await openPlannerDateSettings(page);
    await expect(description).toHaveValue("Walk the old city");
    await description.fill(original);
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog.getByRole("status")).toHaveText("Changes saved.");
  });

  test("displays day list", async ({ page }) => {
    const daysSection = page.getByRole("list", { name: /days/i });
    await expect(daysSection).toBeVisible();
  });
});
