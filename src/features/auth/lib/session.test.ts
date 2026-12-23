import { AuthApiError, AuthSessionMissingError, type SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/supabase/types";
import { getViewer } from "./session";

vi.unmock("@supabase/supabase-js");

function clientFailingWith(error: Error) {
  return {
    auth: { getUser: async () => ({ data: { user: null }, error }) },
  } as unknown as SupabaseClient<Database>;
}

describe("getViewer", () => {
  it.each([
    new AuthSessionMissingError(),
    new AuthApiError("Invalid Refresh Token: Session Expired", 400, "session_expired"),
    new AuthApiError("User from sub claim in JWT does not exist", 403, "user_not_found"),
  ])("treats a dead session as signed out: $message", async (error) => {
    await expect(getViewer(clientFailingWith(error))).resolves.toBeNull();
  });

  it("does not report an unavailable auth service as signed out", async () => {
    const error = new AuthApiError("Service unavailable", 503, "unexpected_failure");
    await expect(getViewer(clientFailingWith(error))).rejects.toBe(error);
  });
});
