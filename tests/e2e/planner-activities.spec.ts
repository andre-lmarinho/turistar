import { expect, test } from "@playwright/test";

import { goToPlannerPage, openInlineActivity } from "./helpers/plannerUi";

test.describe("Planner Activities", () => {
  test.beforeEach(async ({ page }) => {
    await goToPlannerPage(page);
  });

  test("cancels activity creation by clicking cancel button", async ({ page }) => {
    const inlineInput = await openInlineActivity(page);
    await expect(inlineInput).toBeVisible();

    const cancelButton = page.getByRole("button", { name: /cancel/i }).first();
    await expect(cancelButton).toBeVisible();
    await cancelButton.click();

    await expect(inlineInput).not.toBeVisible();
  });

  test("has action buttons when adding activity", async ({ page }) => {
    await openInlineActivity(page);

    const cancelButton = page.getByRole("button", { name: /cancel/i }).first();
    await expect(cancelButton).toBeVisible();

    const saveButton = page.getByRole("dialog").getByRole("button", { name: "Add activity" });
    await expect(saveButton).toBeVisible();
  });
});
