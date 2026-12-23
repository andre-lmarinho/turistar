import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import { clientEnv } from "@/lib/env/clientEnv";

import { getE2EClient } from "./e2e";
import type { Database } from "./types";

export const supabase: SupabaseClient<Database> =
  getE2EClient() ??
  createBrowserClient<Database>(clientEnv.NEXT_PUBLIC_SUPABASE_URL, clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY);
