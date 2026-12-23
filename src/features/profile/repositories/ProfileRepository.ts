import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { ApplicationError, SupabaseError } from "@/lib/errors";
import type { Database } from "@/supabase/types";

import type { Profile, ProfileUpdate } from "../types";

const UNIQUE_VIOLATION = "23505";

export class ProfileRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async existsBySlug(slug: string): Promise<boolean> {
    const { data, error } = await this.client.from("profiles").select("id").eq("slug", slug).maybeSingle();

    if (error) {
      throw new SupabaseError({ operation: "existsBySlug", identifiers: { slug }, error });
    }

    return data !== null;
  }

  async fetchProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await this.client
      .from("profiles")
      .select("slug, display_name")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      throw new SupabaseError({ operation: "fetchProfile", identifiers: { userId }, error });
    }

    return data && { slug: data.slug, displayName: data.display_name };
  }

  async updateProfile(userId: string, { slug, displayName }: ProfileUpdate): Promise<void> {
    const { error } = await this.client
      .from("profiles")
      .update({ slug, display_name: displayName })
      .eq("id", userId)
      .select("id")
      .single();

    if (error?.code === UNIQUE_VIOLATION) {
      throw new ApplicationError("CONFLICT", "Username is already in use.", { cause: error });
    }
    if (error) {
      throw new SupabaseError({ operation: "updateProfile", identifiers: { userId, slug }, error });
    }
  }
}
