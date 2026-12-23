import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import { clientEnv } from "@/lib/env/clientEnv";

import { getE2EClient } from "./e2e";
import type { Database } from "./types";

export function createSupabaseServerClient(): SupabaseClient<Database> {
  const e2eClient = getE2EClient();
  if (e2eClient) return e2eClient;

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
