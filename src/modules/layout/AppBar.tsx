import { getViewer } from "@/features/auth/lib/session";
import { ProfileRepository } from "@/features/profile/repositories/ProfileRepository";
import { ProfileService } from "@/features/profile/services/ProfileService";
import { createSupabaseServerClient } from "@/supabase/server";
import { Logo } from "@/ui/components/logo";

import { AvatarMenu } from "./AvatarMenu";

export async function AppBar() {
  const viewer = await getViewer();
  if (!viewer) return null;

  const { slug, displayName } = await new ProfileService(
    new ProfileRepository(createSupabaseServerClient())
  ).getViewerProfile(viewer.id);

  return (
    <header className="border-border bg-card text-foreground sticky top-0 z-40 shrink-0 border-b">
      <nav className="flex min-h-16 w-full items-center justify-between gap-4 px-3 md:px-6 xl:px-8">
        <Logo href={slug ? `/u/${slug}` : "/"} />
        <AvatarMenu displayName={displayName} email={viewer.email ?? null} slug={slug} />
      </nav>
    </header>
  );
}
