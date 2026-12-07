import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

import {
  goToPlannerPage,
  openInlineActivity,
  openPlannerDateSettings,
  openPlannerMode,
} from "./helpers/plannerUi";

test.describe("Planner Smoke Tests", () => {
  test.beforeEach(async ({ page }) => {
    await goToPlannerPage(page);
  });

  test("displays days list", async ({ page }) => {
    const daysSection = page.getByRole("list", { name: /days/i });
    await expect(daysSection).toBeVisible();
  });

  test("renders a day entry", async ({ page }) => {
    const firstDay = page.getByRole("list", { name: /days/i }).getByRole("listitem").first();
    await expect(firstDay).toBeVisible();
  });

  test("displays add activity button in each day", async ({ page }) => {
    const addButton = page.getByRole("button", { name: /add activity/i }).first();
    await expect(addButton).toBeVisible();
  });

  test("displays status indicator", async ({ page }) => {
    const status = page.getByRole("status");
    await expect(status.first()).toBeVisible();
  });

  test("displays budget tab button", async ({ page }) => {
    const budgetButton = page.getByRole("button", { name: /budget/i });
    await expect(budgetButton).toBeVisible();
  });

  test("displays budget section when tab is clicked", async ({ page }) => {
    await openPlannerMode(page, "budget");
    const budgetSection = page.getByRole("region", { name: /total spent/i });
    await expect(budgetSection).toBeVisible();
  });

  test("displays navigation tabs", async ({ page }) => {
    await expect(page.getByTestId("planner-mode-overview")).toBeVisible();
  });

  test("opens with the itinerary selected", async ({ page }) => {
    await expect(page.getByTestId("planner-mode-overview")).toHaveAttribute("aria-pressed", "true");
  });

  test("displays share button", async ({ page }) => {
    const shareButton = page.getByRole("button", { name: /share planner/i });
    await expect(shareButton).toBeVisible();
  });

  test("displays the date picker in General", async ({ page }) => {
    const dateButton = await openPlannerDateSettings(page);
    await expect(dateButton).toBeVisible();
  });

  for (const mode of ["overview", "kanban"]) {
    test(`${mode} marks the insertion point without moving cards until drop`, async ({ page }) => {
      const modeButton = page.getByTestId(`planner-mode-${mode}`).filter({ visible: true }).first();
      await modeButton.click();
      const suffix = randomUUID().slice(0, 8);
      const firstTitle = `UX drag first ${suffix}`;
      const secondTitle = `UX drag second ${suffix}`;
      for (const title of [firstTitle, secondTitle]) {
        const input = await openInlineActivity(page);
        await input.fill(title);
        await page.getByTestId("activity-notes").click();
        await page.getByTestId("activity-submit").click();
        await expect(page.getByRole("dialog")).toHaveCount(0);
      }

      const titles = page
        .getByTestId("day-scroll")
        .first()
        .getByRole("button", { name: new RegExp(`^UX drag (first|second) ${suffix}$`) });
      await expect(titles).toHaveText([firstTitle, secondTitle]);
      const firstCard = page.getByRole("button", { name: firstTitle, exact: true });
      const secondCard = page.getByRole("button", { name: secondTitle, exact: true });
      const handle = page.getByRole("button", { name: `Reorder activity: ${secondTitle}`, exact: true });
      await secondCard.scrollIntoViewIfNeeded();
      const source = await secondCard.boundingBox();
      const target = await firstCard.boundingBox();
      expect(source).not.toBeNull();
      expect(target).not.toBeNull();
      if (!source || !target) return;

      await page.mouse.move(source.x + 40, source.y + source.height / 2);
      await page.mouse.down();
      await page.mouse.move(target.x + 40, target.y + target.height / 2, { steps: 12 });
      await expect(page.locator("[data-drop-indicator]")).toBeVisible();
      await expect(titles).toHaveText([firstTitle, secondTitle]);
      await page.mouse.up();
      await expect(page.locator("[data-drop-indicator]")).toHaveCount(0);
      await expect(titles).toHaveText([secondTitle, firstTitle]);
      await expect(page.getByRole("dialog")).toHaveCount(0);

      await secondCard.click();
      if ((await page.getByRole("dialog").count()) === 0) await secondCard.click();
      await expect(page.getByRole("dialog").getByTestId("activity-title")).toHaveValue(secondTitle);
      await page.getByRole("button", { name: "Done", exact: true }).click();

      await handle.focus();
      await page.keyboard.press("Space");
      await expect(handle).toHaveAttribute("aria-pressed", "true");
      // KeyboardSensor attaches its listener in a timer; a frame alone can finish before that task.
      await page.evaluate(
        () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
      );
      await page.keyboard.press("ArrowDown");
      await expect(page.locator("[data-drop-indicator]")).toBeVisible();
      await expect(titles).toHaveText([secondTitle, firstTitle]);
      await page.keyboard.press("Space");
      await expect(titles).toHaveText([firstTitle, secondTitle]);

      await page.reload();
      await modeButton.click();
      await expect(titles).toHaveText([firstTitle, secondTitle]);
      for (const title of [firstTitle, secondTitle]) {
        await page.getByRole("button", { name: title, exact: true }).click();
        await page.getByRole("dialog").getByTestId("activity-delete-trigger").click();
        await page.getByRole("alertdialog").getByRole("button", { name: "Delete", exact: true }).click();
        await expect(page.getByRole("button", { name: title, exact: true })).toHaveCount(0);
      }
    });
  }
});
