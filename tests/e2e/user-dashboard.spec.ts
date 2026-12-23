import { expect, test } from "@playwright/test";

import { authenticateE2EUser } from "./helpers/auth";
import { goToUserPlanners, openPlannerCreationPopover } from "./helpers/plannerUi";

test.describe("User dashboard", () => {
  test("sends a signed-in traveler from the home path to their dashboard", async ({ page }) => {
    await authenticateE2EUser(page);
    await page.goto("/u");
    await expect(page).toHaveURL(/\/u\/e2e-owner$/);
  });

  test("loads planners and creates a new planner", async ({ page }) => {
    await goToUserPlanners(page);

    await expect(page.getByRole("link", { name: "E2E Destination" })).toBeVisible();

    await openPlannerCreationPopover(page);

    await page.getByPlaceholder("Destination").fill("Paris");
    await page.getByTestId("create-trip-submit").click();

    await expect(page).toHaveURL(/\/p\/plan-e2e-001/);
  });

  test("renders the travel map section", async ({ page }) => {
    await goToUserPlanners(page);

    await expect(page.getByRole("heading", { name: "Your travel map" })).toBeVisible();
    await expect(page.getByText("On your map", { exact: true })).toBeVisible();
    await expect(page.getByText("Yet to explore", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
  });

  test("zooms the travel map from the keyboard", async ({ page }) => {
    await goToUserPlanners(page);

    const zoomIn = page.getByRole("button", { name: "Zoom in" });
    const zoomOut = page.getByRole("button", { name: "Zoom out" });

    await expect(zoomOut).toBeDisabled();

    await zoomIn.focus();
    await page.keyboard.press("Enter");
    await expect(zoomOut).toBeEnabled();

    await page.getByRole("button", { name: "Reset map" }).focus();
    await page.keyboard.press("Enter");
    await expect(zoomOut).toBeDisabled();
  });

  test("opens country details on activation and restores focus on Escape", async ({ page }) => {
    await goToUserPlanners(page);
    const country = page
      .getByRole("group", { name: "World travel map" })
      .getByRole("button", { name: "Brazil", exact: true });
    const details = page.getByRole("dialog", { name: "Brazil" });

    await country.focus();
    await page.keyboard.press("Enter");

    await expect(details).toBeVisible();
    await expect(details).toBeFocused();
    await expect(page.getByRole("tooltip")).toBeHidden();

    await page.keyboard.press("Escape");
    await expect(details).toBeHidden();
    await expect(country).toBeFocused();
  });

  test("shows the close tooltip when keyboard reaches the X", async ({ page }) => {
    await goToUserPlanners(page);

    const country = page
      .getByRole("group", { name: "World travel map" })
      .getByRole("button", { name: "Brazil", exact: true });
    const details = page.getByRole("dialog", { name: "Brazil" });

    await country.focus();
    await page.keyboard.press("Enter");
    await expect(details).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(details.getByRole("button", { name: "Close" })).toBeFocused();
    await expect(page.getByRole("tooltip")).toBeVisible();
  });

  test("keeps the date picker within the mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await goToUserPlanners(page);
    await openPlannerCreationPopover(page);

    const dateTrigger = page.getByRole("button", { name: /travel dates/i });
    await dateTrigger.click();
    const calendar = page.locator("[data-slot='popover-content']");
    await expect(calendar).toBeVisible();
    await expect
      .poll(async () => {
        const bounds = await calendar.boundingBox();
        return Boolean(
          bounds &&
            bounds.x >= 0 &&
            bounds.y >= 0 &&
            bounds.x + bounds.width <= 390 &&
            bounds.y + bounds.height <= 844
        );
      })
      .toBe(true);

    await page.keyboard.press("Escape");
    await expect(calendar).toHaveCount(0);
    await expect(dateTrigger).toBeFocused();
    await expect(page.getByRole("dialog", { name: "Create a trip", exact: true })).toBeVisible();
  });
});
