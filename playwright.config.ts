import { defineConfig } from "@playwright/test";
import { baseURL } from "./tests/e2e/env";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 10 * 1000,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  use: {
    baseURL,
    viewport: { width: 1280, height: 720 },
    trace: "on-first-retry",
  },
  webServer: {
    command: "pnpm dev:e2e",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 2 * 60 * 1000,
  },
});
