import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { FetchCreateContextFnOptions } from "@trpc/server/adapters/fetch";
import { getViewer, type Viewer } from "@/features/auth/lib/session";
import { createSupabaseServerClient } from "@/supabase/server";
import type { Database } from "@/supabase/types";

export type TRPCContext = {
  /** Links the log lines of one request. */
  requestId: string;
  supabase: SupabaseClient<Database>;
  viewer: Viewer | null;
};

export async function createTRPCContext({ req }: FetchCreateContextFnOptions): Promise<TRPCContext> {
  const supabase = createSupabaseServerClient();

  try {
    return {
      requestId: req.headers.get("x-request-id")?.trim() || crypto.randomUUID(),
      supabase,
      viewer: await getViewer(supabase),
    };
  } catch (cause) {
    const { pathname } = new URL(req.url);
    throw new Error(`createTRPCContext failed: method=${req.method} path=${pathname}`, { cause });
  }
}
