import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { ApplicationError } from "@/lib/errors";
import { PhotoStorage } from "@/lib/storage/photoStorage";
import type { Database } from "@/supabase/types";

import { normalizeUsername, validUsername } from "../lib/validUsername";
import { ProfileRepository } from "../repositories/ProfileRepository";
import type { Profile, ProfileUpdate } from "../types";

const JPEG_START = Buffer.from([0xff, 0xd8, 0xff]);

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
    const jpeg = image === null ? null : Buffer.from(image, "base64");
    if (jpeg && !jpeg.subarray(0, 3).equals(JPEG_START)) {
      throw new ApplicationError("BAD_REQUEST", "setPhoto: the image is not a JPEG");
    }

    const oldPath = await this.repo.fetchPhotoPath(userId);
    const path = jpeg && `${userId}/${crypto.randomUUID()}.jpg`;
    if (path) await this.photos.upload(path, jpeg);
    try {
      await this.repo.updatePhotoPath(userId, path);
    } catch (error) {
      if (path) await this.photos.remove(path).catch(() => {});
      throw error;
    }
    // The change is saved. A file that stays behind is not worth an error to the user.
    if (oldPath) {
      await this.photos.remove(oldPath).catch((error) => {
        console.error("Failed to delete the replaced photo", { userId, error });
      });
    }
  }

  async isUsernameAvailable(username: string): Promise<boolean> {
    const slug = normalizeUsername(username);
    return validUsername(slug) && !(await this.repo.existsBySlug(slug));
  }
}

export function createProfileService(client: SupabaseClient<Database>): ProfileService {
  return new ProfileService(new ProfileRepository(client), new PhotoStorage(client));
}
