import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { ApplicationError, SupabaseError } from "@/lib/errors";
import { photoUrl } from "@/lib/storage/photoStorage";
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
      .select("slug, display_name, avatar_url")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      throw new SupabaseError({ operation: "fetchProfile", identifiers: { userId }, error });
    }

    return (
      data && {
        slug: data.slug,
        displayName: data.display_name,
        photoUrl: photoUrl(this.client, data.avatar_url),
      }
    );
  }

  async fetchPhotoPath(userId: string): Promise<string | null> {
    const { data, error } = await this.client.from("profiles").select("avatar_url").eq("id", userId).single();

    if (error) {
      throw new SupabaseError({ operation: "fetchPhotoPath", identifiers: { userId }, error });
    }

    return data.avatar_url;
  }

  async updatePhotoPath(userId: string, path: string | null): Promise<void> {
    const { error } = await this.client
      .from("profiles")
      .update({ avatar_url: path })
      .eq("id", userId)
      .select("id")
      .single();

    if (error) {
      throw new SupabaseError({ operation: "updatePhotoPath", identifiers: { userId }, error });
    }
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
