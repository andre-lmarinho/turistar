import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { SupabaseError } from "@/lib/errors";
import type { Database } from "@/supabase/types";

const BUCKET = "photos";
const ONE_YEAR = "31536000";

/**
 * The only file that knows where photos are. The database keeps paths and the screens get addresses from here,
 * so a move to another service means a copy of the files and a change to this file.
 */
export class PhotoStorage {
  constructor(private readonly client: SupabaseClient<Database>) {}

  /** A path is never used twice, so browsers can keep the photo. */
  async upload(path: string, jpeg: Uint8Array): Promise<void> {
    const { error } = await this.client.storage
      .from(BUCKET)
      .upload(path, jpeg, { contentType: "image/jpeg", cacheControl: ONE_YEAR });
    if (error) throw new SupabaseError({ operation: "uploadPhoto", identifiers: { path }, error });
  }

  async remove(path: string): Promise<void> {
    const { error } = await this.client.storage.from(BUCKET).remove([path]);
    if (error) throw new SupabaseError({ operation: "removePhoto", identifiers: { path }, error });
  }
}

export function photoUrl(client: SupabaseClient<Database>, path: string | null | undefined): string | null {
  return path ? client.storage.from(BUCKET).getPublicUrl(path).data.publicUrl : null;
}
