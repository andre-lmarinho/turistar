// Regenerates the README screenshots from the demo trip. See CONTRIBUTING.md#screenshots.
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const BASE_URL = "http://localhost:3000";
const OUTPUT_DIR = new URL("../.github/assets/", import.meta.url);
const VIEWS = ["Board", "Budget"];
const PHONE = { width: 390, height: 740 };
// The border keeps each image visible against GitHub's page background.
const BORDERS = { light: "#d0d7de", dark: "#3d444d" };

/**
 * Puts the screens side by side on a transparent background, with a border and round corners. It encodes WebP in the
 * browser, which avoids an image library.
 */
async function toWebp(page, screens, borderColor, { radius, lineWidth }) {
  const dataUrl = await page.evaluate(
    async ({ sources, borderColor, radius, lineWidth }) => {
      const gap = 48;
      const images = await Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = source;
          await image.decode();
          return image;
        })
      );
      const { width, height } = images[0];
      const canvas = document.createElement("canvas");
      canvas.width = (width + gap) * images.length - gap;
      canvas.height = height;
      const context = canvas.getContext("2d");
      context.strokeStyle = borderColor;
      context.lineWidth = lineWidth;
      for (const [index, image] of images.entries()) {
        const x = index * (width + gap);
        context.beginPath();
        context.roundRect(x + lineWidth / 2, lineWidth / 2, width - lineWidth, height - lineWidth, radius);
        context.save();
        context.clip();
        context.drawImage(image, x, 0);
        context.restore();
        context.stroke();
      }
      return canvas.toDataURL("image/webp", 0.88);
    },
    {
      sources: screens.map((png) => `data:image/png;base64,${png.toString("base64")}`),
      borderColor,
      radius,
      lineWidth,
    }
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

    const failOnMissingTiles = () => {
      if (failedTiles.length === 0) return;
      throw new Error(`Map tiles failed with status ${failedTiles[0]}. Set CARTO_KEY in .env.local.`);
    };

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: /explore the demo/i }).click();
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

      const file = `${view.toLowerCase()}-${colorScheme}.webp`;
      await writeFile(
        new URL(file, OUTPUT_DIR),
        await toWebp(encoder, [await page.screenshot()], borderColor, { radius: 24, lineWidth: 2 })
      );
      console.log(`.github/assets/${file}`);
    }

    // The same session on a phone: the dashboard, then each planner view.
    await page.setViewportSize(PHONE);
    const phoneScreens = [];
    for (const view of ["Itinerary", /^Ideas/, "Budget"]) {
      await page.getByRole("button", { name: view, exact: true }).click();
      await page.mouse.move(195, 5);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1500);
      phoneScreens.push(await page.screenshot());
    }
    await page.goto(`${BASE_URL}/u/demouser`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /got it/i }).click();
    await page.addStyleTag({ content: "nextjs-portal { display: none }" });
    await page.waitForTimeout(1500);
    phoneScreens.unshift(await page.screenshot());
    failOnMissingTiles();
    await writeFile(
      new URL(`mobile-${colorScheme}.webp`, OUTPUT_DIR),
      await toWebp(encoder, phoneScreens, borderColor, { radius: 56, lineWidth: 4 })
    );
    console.log(`.github/assets/mobile-${colorScheme}.webp`);

    await context.close();
  }
} finally {
  await browser.close();
}
