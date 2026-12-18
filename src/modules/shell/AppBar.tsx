import { getViewer } from "@/features/auth/lib/session";
import { ProfileRepository } from "@/features/profile/repositories/ProfileRepository";
import { ProfileService } from "@/features/profile/services/ProfileService";
import { createSupabaseServerClient } from "@/supabase/server";
import { Logo } from "@/ui/components/display";

import { AvatarMenu } from "./AvatarMenu";

export async function AppBar() {
  const viewer = await getViewer();
  if (!viewer) return null;

  const { slug, displayName } = await new ProfileService(
    new ProfileRepository(createSupabaseServerClient())
  ).getViewerProfile(viewer.id);

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b bg-background text-foreground">
      <nav className="flex min-h-16 w-full items-center justify-between gap-4 px-4 md:px-6">
        <Logo href={slug ? `/u/${slug}` : "/"} />
        <AvatarMenu displayName={displayName} slug={slug} email={viewer.email ?? null} />
      </nav>
    </header>
  );
}
