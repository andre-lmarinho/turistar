import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { ApplicationError } from "@/lib/errors";
import type { Database } from "@/supabase/types";

import { normalizeUsername, validUsername } from "../lib/validUsername";
import { ProfileRepository } from "../repositories/ProfileRepository";
import type { Profile, ProfileUpdate } from "../types";

export class ProfileService {
  constructor(private readonly repo: ProfileRepository) {}

  async getProfile(userId: string): Promise<Profile> {
    const profile = await this.repo.fetchProfile(userId);
    if (!profile) throw new ApplicationError("NOT_FOUND", "Profile not found.");
    return profile;
  }

  async updateProfile(userId: string, update: ProfileUpdate): Promise<void> {
    await this.repo.updateProfile(userId, update);
  }

  async isUsernameAvailable(username: string): Promise<boolean> {
    const slug = normalizeUsername(username);
    return validUsername(slug) && !(await this.repo.existsBySlug(slug));
  }
}

export function createProfileService(client: SupabaseClient<Database>): ProfileService {
  return new ProfileService(new ProfileRepository(client));
}
