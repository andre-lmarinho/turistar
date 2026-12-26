import { z } from "zod";

import { normalizeUsername, validUsername } from "./lib/validUsername";

export const MAX_DISPLAY_NAME_LENGTH = 80;

/** Width and height in pixels. Larger than the app shows it today, so nobody has to upload it again. */
export const PHOTO_SIZE = 512;
const MAX_PHOTO_BYTES = 512 * 1024;

export const ProfileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(MAX_DISPLAY_NAME_LENGTH),
  slug: z
    .string()
    .transform(normalizeUsername)
    .refine(validUsername, "Username must use lowercase letters, numbers, or hyphens."),
});

/** A square JPEG, or null to go back to the initial. */
export const PhotoUpdateSchema = z.object({
  image: z
    .base64()
    .max(Math.ceil(MAX_PHOTO_BYTES / 3) * 4)
    .nullable(),
});

export type ProfileUpdate = z.infer<typeof ProfileUpdateSchema>;

export type Profile = {
  slug: string;
  displayName: string | null;
  photoUrl: string | null;
};
