import type { Page } from "@playwright/test";

import { baseURL } from "../env";

export const E2E_USER_ID = "e2e-owner";
export const E2E_USER_SLUG = "e2e-owner";

export async function authenticateE2EUser(page: Page) {
  const context = page.context();
  await context.addCookies([{ name: "e2e-user-id", value: E2E_USER_ID, url: baseURL }]);
  // The place search calls Geoapify. A test that needs suggestions routes them on its page.
  await context.route(/\/api\/places\/(city-country|search)\?/, (route) =>
    route.fulfill({ json: { results: [] } })
  );
}
