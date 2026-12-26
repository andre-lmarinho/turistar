import { expect, test } from "@playwright/test";

test("starts the desktop LCP image before stylesheets finish loading", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let releaseStyles: () => void = () => {};
  const stylesReleased = new Promise<void>((resolve) => {
    releaseStyles = resolve;
  });
  let stylesheetRequested = false;
  // `page.route` turns off the browser cache, so the preload that React adds again on hydration is a second request.
  const imageUrls = new Set<string>();
  page.on("request", (request) => {
    if (request.resourceType() === "image" && request.url().includes("paris.")) imageUrls.add(request.url());
  });
  await page.route("**/*.css*", async (route) => {
    stylesheetRequested = true;
    await stylesReleased;
    await route.continue();
  });

  try {
    await page.goto("/", { waitUntil: "commit" });
    await expect.poll(() => stylesheetRequested).toBe(true);
    await expect.poll(() => imageUrls.size).toBe(1);
  } finally {
    releaseStyles();
  }
  await page.waitForLoadState("load");
  const leadPhoto = page.locator("aside img").first();
  await expect(leadPhoto).toBeVisible();
  await expect
    .poll(() => leadPhoto.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  expect(imageUrls.size).toBe(1);
});

test("does not download the desktop illustration on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1023, height: 900 });
  const imageRequests: string[] = [];
  page.on("request", (request) => {
    if (
      request.resourceType() === "image" &&
      /(?:paris|coast|alps|mountains|kyoto|venice)\./.test(request.url())
    ) {
      imageRequests.push(request.url());
    }
  });

  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("aside")).toBeHidden();
  expect(imageRequests).toEqual([]);
});
