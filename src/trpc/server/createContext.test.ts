import { beforeEach, expect, it, vi } from "vitest";

import { createTRPCContext } from "./createContext";

const { getViewer } = vi.hoisted(() => ({ getViewer: vi.fn() }));
vi.mock("@/features/auth/lib/session", () => ({ getViewer }));
vi.mock("@/supabase/server", () => ({ createSupabaseServerClient: () => ({}) }));

const contextFor = (headers: Record<string, string>) =>
  createTRPCContext({
    req: new Request("https://turistar.me/api/trpc/viewer.plan.update?input=secret", { headers }),
  } as Parameters<typeof createTRPCContext>[0]);

beforeEach(() => {
  getViewer.mockReset().mockResolvedValue(null);
});

it("keeps the request ID that a proxy assigned", async () => {
  expect((await contextFor({ "x-request-id": "  trace-123  " })).requestId).toBe("trace-123");
});

it.each<Record<string, string>>([{}, { "x-request-id": "   " }])(
  "creates a request ID for the headers %j",
  async (headers) => {
    expect((await contextFor(headers)).requestId).toMatch(/^[\da-f-]{36}$/);
  }
);

it("names the request when the session cannot be read, without its input", async () => {
  getViewer.mockRejectedValue(new Error("Auth unavailable"));
  await expect(contextFor({})).rejects.toThrow(
    /^createTRPCContext failed: method=GET path=\/api\/trpc\/viewer\.plan\.update$/
  );
});
