import { AuthApiError, AuthSessionMissingError, type SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/supabase/types";
import { getViewer } from "./session";

vi.unmock("@supabase/supabase-js");

function clientAnswering(result: { data: { user: unknown }; error: unknown }) {
  return { auth: { getUser: async () => result } } as unknown as SupabaseClient<Database>;
}

function clientFailingWith(error: Error) {
  return clientAnswering({ data: { user: null }, error });
}

describe("getViewer", () => {
  it("returns the signed-in user", async () => {
    const client = clientAnswering({ data: { user: { id: "u1", email: "a@example.com" } }, error: null });
    await expect(getViewer(client)).resolves.toEqual({ id: "u1", email: "a@example.com" });
  });

  it.each([
    new AuthSessionMissingError(),
    new AuthApiError("Invalid Refresh Token: Refresh Token Not Found", 400, "refresh_token_not_found"),
    new AuthApiError("Invalid Refresh Token: Already Used", 400, "refresh_token_already_used"),
    new AuthApiError("Invalid Refresh Token: Session Expired", 400, "session_expired"),
    new AuthApiError("Invalid Refresh Token: User Banned", 400, "user_banned"),
    new AuthApiError("User from sub claim in JWT does not exist", 403, "user_not_found"),
  ])("treats a dead session as signed out: $message", async (error) => {
    await expect(getViewer(clientFailingWith(error))).resolves.toBeNull();
  });

  it("does not report an unavailable auth service as signed out", async () => {
    const error = new AuthApiError("Service unavailable", 503, "unexpected_failure");
    await expect(getViewer(clientFailingWith(error))).rejects.toBe(error);
  });
});
