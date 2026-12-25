import type { CookieMethodsServer } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";

import { proxy } from "./proxy";

const mocks = vi.hoisted(() => ({ getClaims: vi.fn() }));

vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, { cookies }: { cookies: CookieMethodsServer }) => ({
    auth: { getClaims: () => mocks.getClaims(cookies) },
  }),
}));

function openPage() {
  return proxy(new NextRequest("https://trips.example.com/u", { headers: { cookie: "session=old" } }));
}

// Next.js passes the changed request headers to the page through these response headers.
function pageHeader(response: Response, name: string) {
  return response.headers.get(`x-middleware-request-${name}`);
}

beforeEach(() => vi.resetAllMocks());

it("sends the browser and the page the same CSP, with a new nonce for each request", async () => {
  const [first, second] = [await openPage(), await openPage()];
  const csp = first.headers.get("Content-Security-Policy");

  expect(csp).toContain("default-src 'self'");
  expect(pageHeader(first, "content-security-policy")).toBe(csp);
  expect(pageHeader(first, "x-nonce")).not.toBe(pageHeader(second, "x-nonce"));
});

it("gives a refreshed session to the browser and the page, and keeps the CSP", async () => {
  mocks.getClaims.mockImplementation(async (cookies: CookieMethodsServer) => {
    await cookies.setAll?.([{ name: "session", value: "new", options: { path: "/" } }], {});
  });
  const response = await openPage();

  expect(response.headers.get("set-cookie")).toContain("session=new");
  expect(pageHeader(response, "cookie")).toBe("session=new");
  expect(response.headers.get("Content-Security-Policy")).toContain("default-src 'self'");
});

it("still opens the page when the auth service fails", async () => {
  mocks.getClaims.mockRejectedValue(new Error("auth down"));
  expect((await openPage()).status).toBe(200);
});
