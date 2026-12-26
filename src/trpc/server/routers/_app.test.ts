import { createMockSupabaseClient, createQueryChain, SUPABASE_ERRORS } from "@tests/utils/supabase";
import { TRPCError } from "@trpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Viewer } from "@/features/auth/lib/session";

import type { TRPCContext } from "../createContext";
import { createCallerFactory } from "../trpc";
import { appRouter } from "./_app";

const { serviceRoleClient } = vi.hoisted(() => ({ serviceRoleClient: vi.fn() }));
const { getLocale } = vi.hoisted(() => ({ getLocale: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale }));
vi.mock("@/supabase/serviceRole", () => ({ createSupabaseServiceRoleClient: serviceRoleClient }));

const viewer: Viewer = { id: "00000000-0000-4000-8000-000000000001", email: "user@example.com" };

function callerFor(context: Partial<TRPCContext>) {
  return createCallerFactory(appRouter)({
    requestId: "test",
    supabase: createMockSupabaseClient(),
    viewer: null,
    ...context,
  });
}

describe("viewer procedures", () => {
  const visitor = callerFor({});

  it.each([
    ["profile", () => visitor.viewer.profile.update({ displayName: "Ada", slug: "ada" })],
    ["budget", () => visitor.viewer.budget.entries({ planId: "plan-1" })],
    ["events", () => visitor.viewer.events.list({ planId: "plan-1", sinceVersion: 0 })],
    ["members", () => visitor.viewer.members.get({ planId: "plan-1" })],
    ["plan", () => visitor.viewer.plan.update({ planId: "plan-1", title: "Trip" })],
  ])("require a signed-in viewer for %s", async (_domain, call) => {
    await expect(call()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("read the expenses of a plan from the database", async () => {
    const entry = { id: "entry-1", amount: 120, category: "food", description: "Lunch", day: null };
    const supabase = createMockSupabaseClient({ fromData: { budget_entries: [entry] } });
    await expect(
      callerFor({ supabase, viewer }).viewer.budget.entries({ planId: "plan-1" })
    ).resolves.toEqual([entry]);
  });

  it.each([
    ["pt-BR", "BRL"],
    ["en", "USD"],
  ])("start a trip created in %s in %s", async (locale, currency) => {
    getLocale.mockResolvedValue(locale);
    const supabase = createMockSupabaseClient();
    vi.mocked(supabase.rpc).mockReturnValue(createQueryChain({ result_plan_id: "plan-1" }) as never);
    await callerFor({ supabase, viewer }).viewer.plan.create({
      title: "Trip",
      destination: { name: "Rome" },
      startDate: "2027-04-10",
      endDate: "2027-04-12",
    });
    expect(supabase.rpc).toHaveBeenCalledWith(
      "create_full_plan",
      expect.objectContaining({ _currency: currency })
    );
  });

  it("reject a plan update that changes nothing", async () => {
    await expect(callerFor({ viewer }).viewer.plan.update({ planId: "plan-1" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("answer an application error with its own code", async () => {
    const supabase = createMockSupabaseClient();
    vi.mocked(supabase.from).mockReturnValue(createQueryChain(null, SUPABASE_ERRORS.CONFLICT) as never);
    const call = callerFor({ supabase, viewer }).viewer.profile.update({ displayName: "Ada", slug: "ada" });
    await expect(call).rejects.toBeInstanceOf(TRPCError);
    await expect(call).rejects.toMatchObject({ code: "CONFLICT" });
  });
});

describe("public.profile.availability", () => {
  beforeEach(() => {
    serviceRoleClient.mockReset().mockReturnValue(createMockSupabaseClient());
  });

  it("tells a visitor whether a username is free", async () => {
    await expect(callerFor({}).public.profile.availability({ username: "alice" })).resolves.toEqual({
      available: true,
    });
  });

  it("rejects an empty username before it opens the privileged client", async () => {
    await expect(callerFor({}).public.profile.availability({ username: " " })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(serviceRoleClient).not.toHaveBeenCalled();
  });
});
