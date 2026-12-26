import type { Activity } from "@/features/activity/types";
import { photoUrl } from "@/lib/storage/photoUrl";
import { supabase } from "@/supabase/client";

/**
 * The photo that someone added, or the one that came with the place. An added photo is already small,
 * and `next/image` only knows the hosts of the place photos.
 */
export function activityImage({ photo, imageUrl }: Pick<Activity, "photo" | "imageUrl">): {
  src: string | undefined;
  unoptimized: boolean;
} {
  return {
    src: photoUrl(supabase, photo) ?? (imageUrl?.trim() || undefined),
    unoptimized: Boolean(photo),
  };
}
