import { createMockSupabaseClient, createSupabaseError } from "@tests/utils/mocks";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createTRPCInnerContext } from "../../createContext";
import { onErrorHandler } from "../../onError";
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

describe("viewerRouter error responses", () => {
  afterEach(() => vi.restoreAllMocks());

  async function addMember(databaseError: Error) {
    const log = {
      error: vi.spyOn(console, "error").mockImplementation(() => {}),
      warn: vi.spyOn(console, "warn").mockImplementation(() => {}),
    };
    const supabase = createMockSupabaseClient({ fromData: { plans: { id: "plan-1", user_id: "owner-1" } } });
    vi.spyOn(supabase, "rpc").mockResolvedValue({ data: null, error: databaseError } as never);

    const response = await fetchRequestHandler({
      createContext: () =>
        createTRPCInnerContext({
          viewer: { id: "owner-1", email: "owner@example.com" },
          requestMeta: { ip: null, requestId: "request-1", userAgent: null },
          supabase,
        }),
      endpoint: "/api/trpc",
      onError: onErrorHandler,
      req: new Request("https://turistar.me/api/trpc/viewer.members.add", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ json: { planId: "plan-1", email: "guest@example.com", tier: "member" } }),
      }),
      router: appRouter,
    });
    const text = await response.text();
    return { log, status: response.status, text, error: JSON.parse(text).error.json };
  }

  it("keeps database details in the server log and out of the response", async () => {
    const { log, status, text, error } = await addMember(createSupabaseError("relation is broken", "42P01"));

    expect(status).toBe(500);
    expect(error.message).toBe("Request failed.");
    expect(error.data).toEqual({
      code: "INTERNAL_SERVER_ERROR",
      httpStatus: 500,
      path: "viewer.members.add",
    });
    expect(text).not.toMatch(/Supabase|relation is broken|plan-1/);
    expect(log.error).toHaveBeenCalledWith(
      "trpc.request.failed",
      expect.objectContaining({
        message: expect.stringMatching(/addMemberByEmail \(planId=plan-1.*relation is broken/),
        requestId: "request-1",
      })
    );
  });

  it("sends a stable reason when the invited email has no account", async () => {
    const { log, status, text, error } = await addMember(
      createSupabaseError(
        "add_plan_member_by_email: user not registered for plan_id=plan-1 email=guest@example.com",
        "P0001"
      )
    );

    expect(status).toBe(404);
    expect(error.data).toMatchObject({ code: "NOT_FOUND", reason: "USER_NOT_REGISTERED" });
    expect(text).not.toMatch(/guest@example.com|plan-1/);
    expect(log.warn).toHaveBeenCalledWith(
      "trpc.request.failed",
      expect.objectContaining({ message: expect.stringContaining("planId=plan-1") })
    );
    expect(JSON.stringify(log.warn.mock.calls)).not.toContain("guest@example.com");
  });

  it("does not report other errors of the same database code as a missing account", async () => {
    const { status, error } = await addMember(
      createSupabaseError("add_plan_member_by_email: not authorized for plan_id=plan-1", "P0001")
    );

    expect(status).toBe(500);
    expect(error.data).not.toHaveProperty("reason");
  });
});
