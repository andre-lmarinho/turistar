import { expect, test } from "@playwright/test";

import { goToPlannerPage, openShareDialog } from "./helpers/plannerUi";

test.describe("Planner Members", () => {
  test.beforeEach(async ({ page }) => {
    await goToPlannerPage(page);
  });
  test("invites a member and shows the new member", async ({ page }) => {
    const shareDialog = await openShareDialog(page);
    await shareDialog.getByRole("button", { name: "Invite by email" }).click();
    const emailInput = shareDialog.getByRole("textbox", { name: /email/i });

    await emailInput.fill("new-member@example.com");
    await shareDialog.getByRole("button", { name: "Share", exact: true }).click();

    await expect(shareDialog.getByText("Member added.")).toBeVisible();
    await expect(shareDialog.getByText("new-member", { exact: true })).toBeVisible();
  });
});
