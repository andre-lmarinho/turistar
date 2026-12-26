import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/supabase/types";

export const PHOTO_BUCKET = "photos";

/** The database keeps paths. This is the only code that turns one into an address. */
export function photoUrl(client: SupabaseClient<Database>, path: string | null | undefined): string | null {
  return path ? client.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl : null;
}
