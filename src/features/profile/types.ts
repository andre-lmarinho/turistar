import { z } from "zod";

import { PhotoSchema } from "@/lib/storage/photoSchema";

import { normalizeUsername, validUsername } from "./lib/validUsername";

export const MAX_DISPLAY_NAME_LENGTH = 80;

export const ProfileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(MAX_DISPLAY_NAME_LENGTH),
  slug: z
    .string()
    .transform(normalizeUsername)
    .refine(validUsername, "Username must use lowercase letters, numbers, or hyphens."),
});

/** A square JPEG, or null to go back to the initial. */
export const PhotoUpdateSchema = z.object({ image: PhotoSchema.nullable() });

export type ProfileUpdate = z.infer<typeof ProfileUpdateSchema>;

export type Profile = {
  slug: string;
  displayName: string | null;
  photoUrl: string | null;
};
