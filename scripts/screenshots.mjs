// Regenerates the README screenshots from the demo trip. See CONTRIBUTING.md#screenshots.
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const BASE_URL = "http://localhost:3000";
const OUTPUT_DIR = new URL("../.github/assets/", import.meta.url);
const VIEWS = ["Itinerary", "Board", "Budget"];
// The border keeps each image visible against GitHub's page background.
const BORDERS = { light: "#d0d7de", dark: "#3d444d" };

/** Rounds the corners, adds a border, and encodes WebP in the browser, which avoids an image library. */
async function toWebp(page, png, borderColor) {
  const dataUrl = await page.evaluate(
    async ({ source, borderColor }) => {
      const image = new Image();
      image.src = source;
      await image.decode();

      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d");

      context.roundRect(1, 1, image.width - 2, image.height - 2, 24);
      context.save();
      context.clip();
      context.drawImage(image, 0, 0);
      context.restore();
      context.strokeStyle = borderColor;
      context.lineWidth = 2;
      context.stroke();

      return canvas.toDataURL("image/webp", 0.88);
    },
    { source: `data:image/png;base64,${png.toString("base64")}`, borderColor }
  );

  return Buffer.from(dataUrl.split(",")[1], "base64");
}

const browser = await chromium.launch();

try {
  await mkdir(OUTPUT_DIR, { recursive: true });
  const encoder = await browser.newPage();

  for (const [colorScheme, borderColor] of Object.entries(BORDERS)) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 760 },
      deviceScaleFactor: 2,
      locale: "en-US",
      colorScheme,
    });
    const page = await context.newPage();
    const failedTiles = [];
    page.on("response", (response) => {
      if (response.url().includes("/api/tiles/") && !response.ok()) failedTiles.push(response.status());
    });

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: /explore the demo/i }).click();
    // The demo does not start by itself in a headless browser.
    await page.getByRole("button", { name: /open the demo/i }).click();
    // The demo opens on the Rome trip, restored when the last reset is over an hour old.
    await page.waitForURL("**/p/**");
    await page.getByRole("button", { name: /got it/i }).click();
    await page.waitForLoadState("networkidle");
    await page.addStyleTag({ content: "nextjs-portal { display: none }" });

    for (const view of VIEWS) {
      await page.getByRole("button", { name: view, exact: true }).click();
      await page.mouse.move(640, 5);
      await page.waitForLoadState("networkidle");
      // Map tiles and view transitions fade in after the network settles.
      await page.waitForTimeout(1500);

      if (failedTiles.length > 0) {
        throw new Error(`Map tiles failed with status ${failedTiles[0]}. Set CARTO_KEY in .env.local.`);
      }

      const file = `${view.toLowerCase()}-${colorScheme}.webp`;
      await writeFile(new URL(file, OUTPUT_DIR), await toWebp(encoder, await page.screenshot(), borderColor));
      console.log(`.github/assets/${file}`);
    }

    await context.close();
  }
} finally {
  await browser.close();
}
