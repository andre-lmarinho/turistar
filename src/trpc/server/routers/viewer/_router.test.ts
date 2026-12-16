import { createMockSupabaseClient, createSupabaseError } from "@tests/utils/mocks";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { describe, expect, it, vi } from "vitest";

import { createTRPCInnerContext } from "../../createContext";
import { createCallerFactory } from "../../trpc";
import { appRouter } from "../_app";

function createUnauthenticatedCaller() {
  return createCallerFactory(appRouter)(
    createTRPCInnerContext({
      viewer: null,
      requestMeta: { ip: null, requestId: "viewer-auth-test", userAgent: null },
      supabase: createMockSupabaseClient(),
    })
  );
}

describe("viewerRouter authentication boundary", () => {
  it.each([
    ["profile", () => createUnauthenticatedCaller().viewer.profile.get({})],
    ["profile.ensure", () => createUnauthenticatedCaller().viewer.profile.ensure({})],
    ["budget", () => createUnauthenticatedCaller().viewer.budget.get({ planId: "plan-1" })],
    ["events", () => createUnauthenticatedCaller().viewer.events.list({ planId: "plan-1", sinceVersion: 0 })],
    ["snapshots", () => createUnauthenticatedCaller().viewer.snapshots.get({ planId: "plan-1" })],
    ["members", () => createUnauthenticatedCaller().viewer.members.get({ planId: "plan-1" })],
    ["plan", () => createUnauthenticatedCaller().viewer.plan.update({ planId: "plan-1", title: "Trip" })],
  ])("requires authentication for viewer.%s", async (_domain, call) => {
    await expect(call()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

it("sends the error code to the browser without the database text", async () => {
  const supabase = createMockSupabaseClient({ fromData: { plans: { id: "plan-1", user_id: "owner-1" } } });
  vi.spyOn(supabase, "rpc").mockResolvedValue({
    data: null,
    error: createSupabaseError("relation is broken", "42P01"),
  } as never);
  const response = await fetchRequestHandler({
    createContext: () =>
      createTRPCInnerContext({
        viewer: { id: "owner-1" },
        requestMeta: { ip: null, requestId: "response-test", userAgent: null },
        supabase,
      }),
    endpoint: "/api/trpc",
    req: new Request("https://turistar.me/api/trpc/viewer.members.add", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ json: { planId: "plan-1", email: "guest@example.com", tier: "member" } }),
    }),
    router: appRouter,
  });

  expect((await response.json()).error.json).toMatchObject({
    message: "INTERNAL_SERVER_ERROR",
    data: { code: "INTERNAL_SERVER_ERROR" },
  });
});
