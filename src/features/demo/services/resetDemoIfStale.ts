import "server-only";

import { createSupabaseServerClient } from "@/supabase/server";

import { DemoRepository } from "../repositories/DemoRepository";

// maybe_reset_demo decides in SQL whether a reset is due, so every demo visit can call this.
export async function resetDemoIfStale(): Promise<void> {
  try {
    await new DemoRepository(createSupabaseServerClient()).resetIfStale();
  } catch (error) {
    // A stale demo is still usable, so a failed reset must not block the visit.
    console.error("Failed to reset the demo account", error);
  }
}
