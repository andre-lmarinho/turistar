import { AuthSessionMissingError, type SupabaseClient, type UserResponse } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import type { Database } from "@/supabase/types";

import { getSupabaseMock } from ".";

/** The mock with the user that `authenticateE2EUser` signed in, whom only the server can read from the request. */
export function getSupabaseServerMock(): SupabaseClient<Database> {
  const client = getSupabaseMock();
  client.auth.getUser = async () => {
    const id = (await cookies()).get("e2e-user-id")?.value;
    if (!id) return { data: { user: null }, error: new AuthSessionMissingError() };
    return { data: { user: { id, email: `${id}@e2e.test` } }, error: null } as UserResponse;
  };
  return client;
}
