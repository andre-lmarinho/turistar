import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

import { authenticateE2EUser, E2E_USER_SLUG } from "./auth";

type PlannerMode = "planner" | "budget";

export async function goToUserPlanners(page: Page) {
  await authenticateE2EUser(page);
  await page.goto(`/u/${E2E_USER_SLUG}`);
  await expect(page.getByRole("heading", { name: "Your travels" })).toBeVisible();
}

export async function goToPlannerPage(page: Page) {
  await authenticateE2EUser(page);
  await page.goto("/p/plan-e2e-001");
  await expect(page.getByRole("list", { name: /days/i })).toBeVisible();
  await page.waitForLoadState("networkidle");
}

export async function openPlannerMode(page: Page, mode: PlannerMode) {
  const modeButton = page
    .locator(`[data-testid="planner-mode-${mode === "planner" ? "overview" : mode}"]:visible`)
    .first();
  await expect(modeButton).toBeVisible();

  if ((await modeButton.getAttribute("aria-pressed")) !== "true") {
    await modeButton.click();
  }

  await expect(modeButton).toHaveAttribute("aria-pressed", "true");
  await waitForPlannerMode(page, mode);
}

export async function openInlineActivity(page: Page) {
  const addButton = page.getByTestId("add-activity").first();
  await expect(addButton).toBeVisible();
  await addButton.click();

  const inlineInput = page.getByRole("dialog").getByTestId("activity-title");
  await expect(inlineInput).toBeVisible();

  return inlineInput;
}

export async function openShareDialog(page: Page) {
  const shareButton = page.getByRole("button", { name: /share planner/i });
  await expect(shareButton).toBeVisible();
  await shareButton.click();

  const shareDialog = page.getByRole("dialog", { name: /share planner/i });
  await expect(shareDialog).toBeVisible();

  return shareDialog;
}

export async function openPlannerCreationPopover(page: Page) {
  const createButton = page.getByTestId("create-trip-trigger").first();
  await expect(createButton).toBeVisible();
  await createButton.click();
}

export async function openTripSettings(page: Page) {
  await page.getByRole("button", { name: "Trip settings" }).click();
}

async function waitForPlannerMode(page: Page, mode: PlannerMode) {
  if (mode === "planner") {
    await expect(page.getByRole("list", { name: /days/i })).toBeVisible();
    return;
  }

  await expect(page.getByRole("heading", { name: "Trip total" })).toBeVisible();
}
