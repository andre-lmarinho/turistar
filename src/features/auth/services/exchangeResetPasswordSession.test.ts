import { beforeEach, expect, it, vi } from "vitest";

import { exchangeResetPasswordSession } from "./exchangeResetPasswordSession";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  getClaims: vi.fn(),
  exchangeCodeForSession: vi.fn(),
}));
vi.mock("@/supabase/client", () => ({ supabase: { auth } }));

function openSession(method: string, ageSeconds = 0) {
  const timestamp = Math.floor(Date.now() / 1000) - ageSeconds;
  auth.getSession.mockResolvedValue({ data: { session: {} }, error: null });
  auth.getClaims.mockResolvedValue({ data: { claims: { amr: [{ method, timestamp }] } }, error: null });
}

beforeEach(() => {
  vi.resetAllMocks();
  auth.exchangeCodeForSession.mockResolvedValue({
    data: { session: null },
    error: new Error("Invalid code"),
  });
});

it("accepts the session that the reset link just opened", async () => {
  openSession("recovery");
  expect(await exchangeResetPasswordSession("used")).toEqual({ status: "ready" });
  expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
});

it.each([
  ["password", 0],
  ["recovery", 3601],
])("rejects an invented code on an open session (%s, %s seconds old)", async (method, age) => {
  openSession(method, age);
  expect(await exchangeResetPasswordSession("invented")).toMatchObject({ status: "error" });
  expect(auth.exchangeCodeForSession).toHaveBeenCalledWith("invented");
});

it("exchanges a valid code without an open session", async () => {
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  auth.exchangeCodeForSession.mockResolvedValue({ data: { session: {} }, error: null });
  expect(await exchangeResetPasswordSession("valid")).toEqual({ status: "ready" });
});
