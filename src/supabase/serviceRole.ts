import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@supabase/supabase-js";

import { clientEnv } from "@/lib/env/clientEnv";

import { getE2EClient } from "./e2e";
import type { Database } from "./types";

let serviceRoleClient: SupabaseClient<Database> | null = null;

export function createSupabaseServiceRoleClient(): SupabaseClient<Database> {
  const e2eClient = getE2EClient();
  if (e2eClient) return e2eClient;
  if (serviceRoleClient) return serviceRoleClient;

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    throw new Error("createSupabaseServiceRoleClient failed: missing SUPABASE_SERVICE_ROLE_KEY.");
  }

  serviceRoleClient = createClient<Database>(clientEnv.NEXT_PUBLIC_SUPABASE_URL, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  return serviceRoleClient;
}
