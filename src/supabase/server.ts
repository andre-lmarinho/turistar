import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import { clientEnv } from "@/lib/env/clientEnv";

import type { Database } from "./types";

export function createSupabaseServerClient(): SupabaseClient<Database> {
  // The bundler removes the mock from production only while this check is written out here.
  if (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_E2E === "1") {
    const { getSupabaseServerMock } =
      require("../../tests/e2e/mocks/supabase/server") as typeof import("../../tests/e2e/mocks/supabase/server");
    return getSupabaseServerMock();
  }

  const cookieStorePromise = cookies();

  return createServerClient<Database>(
    clientEnv.NEXT_PUBLIC_SUPABASE_URL,
    clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        async getAll() {
          return (await cookieStorePromise).getAll();
        },
        async setAll(cookiesToSet) {
          const cookieStore = await cookieStorePromise;
          for (const { name, value, options } of cookiesToSet) {
            try {
              cookieStore.set({ name, value, ...options });
            } catch {
              // Next.js does not allow cookie writes while it renders a page; the proxy refreshes the session.
            }
          }
        },
      },
    }
  );
}
