import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { ApplicationError, SupabaseError } from "@/lib/errors";
import type { Database } from "@/supabase/types";

import { PHOTO_BUCKET } from "./photoUrl";

const JPEG_START = Buffer.from([0xff, 0xd8, 0xff]);
const ONE_YEAR = "31536000";
const PAGE_SIZE = 1000;

/**
 * Only this folder knows where the photos are. A move to another service means a copy of the files and
 * a change here.
 */
export class PhotoStorage {
  constructor(private readonly client: SupabaseClient<Database>) {}

  /** Returns the path of the new file. A path is never used twice, so browsers can keep the photo. */
  async upload(folder: string, image: string): Promise<string> {
    const jpeg = Buffer.from(image, "base64");
    if (!jpeg.subarray(0, JPEG_START.length).equals(JPEG_START)) {
      throw new ApplicationError("BAD_REQUEST", "uploadPhoto: the image is not a JPEG");
    }

    const path = `${folder}/${crypto.randomUUID()}.jpg`;
    const { error } = await this.bucket.upload(path, jpeg, {
      contentType: "image/jpeg",
      cacheControl: ONE_YEAR,
    });
    if (error) throw new SupabaseError({ operation: "uploadPhoto", identifiers: { path }, error });
    return path;
  }

  /**
   * Deletes files that nothing shows anymore. The change that replaced them is already saved, so a file
   * that stays behind is not worth an error to the user.
   */
  async discard(paths: string[]): Promise<void> {
    if (paths.length === 0) return;
    const { error } = await this.bucket.remove(paths);
    if (error) console.error("Failed to delete photos", { paths, error });
  }

  async discardFolder(folder: string): Promise<void> {
    const { data, error } = await this.bucket.list(folder, { limit: PAGE_SIZE });
    if (error) return console.error("Failed to list photos", { folder, error });
    await this.discard(data.map(({ name }) => `${folder}/${name}`));
  }

  private get bucket() {
    return this.client.storage.from(PHOTO_BUCKET);
  }
}
