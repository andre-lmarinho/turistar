import { z } from "zod";

import { normalizeUsername, validUsername } from "./lib/validUsername";

export const MAX_DISPLAY_NAME_LENGTH = 80;

export const ProfileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(MAX_DISPLAY_NAME_LENGTH),
  slug: z
    .string()
    .transform(normalizeUsername)
    .refine(validUsername, "Username must use lowercase letters, numbers, or hyphens."),
});

export type ProfileUpdate = z.infer<typeof ProfileUpdateSchema>;

export type Profile = {
  slug: string;
  displayName: string | null;
};
