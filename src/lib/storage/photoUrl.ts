import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/supabase/types";

export const PHOTO_BUCKET = "photos";

/**
 * The database keeps paths. This is the only code that turns one into an address. The faces of the demo are
 * files of the app, and their paths start with a slash.
 */
export function photoUrl(client: SupabaseClient<Database>, path: string | null | undefined): string | null {
  if (path?.startsWith("/")) return path;
  return path ? client.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl : null;
}
