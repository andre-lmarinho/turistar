import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { ApplicationError } from "@/lib/errors";
import { PhotoStorage } from "@/lib/storage/photoStorage";
import type { Database } from "@/supabase/types";

import { normalizeUsername, validUsername } from "../lib/validUsername";
import { ProfileRepository } from "../repositories/ProfileRepository";
import type { Profile, ProfileUpdate } from "../types";

export class ProfileService {
  constructor(
    private readonly repo: ProfileRepository,
    private readonly photos: PhotoStorage
  ) {}

  async getProfile(userId: string): Promise<Profile> {
    const profile = await this.repo.fetchProfile(userId);
    if (!profile) throw new ApplicationError("NOT_FOUND", "Profile not found.");
    return profile;
  }

  async updateProfile(userId: string, update: ProfileUpdate): Promise<void> {
    await this.repo.updateProfile(userId, update);
  }

  /** Shows the new photo before it deletes the old one, so a failure never leaves the profile without its file. */
  async setPhoto(userId: string, image: string | null): Promise<void> {
    const oldPath = await this.repo.fetchPhotoPath(userId);
    const path = image && (await this.photos.upload(userId, image));
    try {
      await this.repo.updatePhotoPath(userId, path);
    } catch (error) {
      if (path) await this.photos.discard([path]);
      throw error;
    }
    if (oldPath) await this.photos.discard([oldPath]);
  }

  async isUsernameAvailable(username: string): Promise<boolean> {
    const slug = normalizeUsername(username);
    return validUsername(slug) && !(await this.repo.existsBySlug(slug));
  }
}

export function createProfileService(client: SupabaseClient<Database>): ProfileService {
  return new ProfileService(new ProfileRepository(client), new PhotoStorage(client));
}
