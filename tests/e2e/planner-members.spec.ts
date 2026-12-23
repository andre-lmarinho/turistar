import { expect, test } from "@playwright/test";

import { goToPlannerPage, openShareDialog } from "./helpers/plannerUi";

test.describe("Planner Members", () => {
  test.beforeEach(async ({ page }) => {
    await goToPlannerPage(page);
  });

  test("can close share dialog", async ({ page }) => {
    const shareDialog = await openShareDialog(page);
    await expect(shareDialog.first()).toBeVisible();

    const closeButton = shareDialog.getByRole("button", { name: /close/i }).first();
    await closeButton.click();

    await expect(shareDialog.first()).not.toBeVisible();
  });
  test("invites a member and shows the new member", async ({ page }) => {
    const shareDialog = await openShareDialog(page);
    const emailInput = shareDialog.getByRole("textbox", { name: /email/i });

    await emailInput.fill("new-member@example.com");
    await shareDialog.getByRole("button", { name: "Share", exact: true }).click();

    await expect(shareDialog.getByText("Member added.")).toBeVisible();
    await expect(shareDialog.getByText("new-member", { exact: true })).toBeVisible();
  });
});
