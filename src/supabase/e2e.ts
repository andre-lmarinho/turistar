import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./types";

export const isE2E = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_E2E === "1";

/** Returns the in-memory client of the end-to-end tests, or null outside them. */
export function getE2EClient(): SupabaseClient<Database> | null {
  // The bundler removes the mock from production only while this check is written out here.
  if (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_E2E === "1") {
    const { getSupabaseMock } =
      require("../../tests/e2e/mocks/supabase") as typeof import("../../tests/e2e/mocks/supabase");
    return getSupabaseMock();
  }
  return null;
}
