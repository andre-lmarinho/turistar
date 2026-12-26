import { getViewer } from "@/features/auth/lib/session";
import { isDemoUser } from "@/features/demo/lib/demo";
import { createProfileService } from "@/features/profile/services/ProfileService";
import { dashboardPath } from "@/lib/urls/paths";
import { createSupabaseServerClient } from "@/supabase/server";
import { Logo } from "@/ui/components/display";

import { AvatarMenu } from "./AvatarMenu";
import { DemoGuideDialog } from "./DemoGuideDialog";

export async function AppBar() {
  const viewer = await getViewer();
  if (!viewer) return null;

  const { slug, displayName, photoUrl } = await createProfileService(createSupabaseServerClient()).getProfile(
    viewer.id
  );

  const isDemo = isDemoUser(viewer.email);

  return (
    <>
      <header className="sticky top-0 z-30 shrink-0 border-b bg-background text-foreground">
        <nav className="flex min-h-16 w-full items-center justify-between gap-4 px-4 md:px-6">
          <Logo href={dashboardPath(slug)} />
          <AvatarMenu
            displayName={displayName}
            // Part of the app, so no visitor can change it and no reset clears it.
            photoUrl={isDemo ? "/demo-avatar.svg" : photoUrl}
            slug={slug}
            email={viewer.email}
          />
        </nav>
      </header>
      {/* The app bar stays mounted between the dashboard and the planner, so one dismissal covers both. */}
      {isDemo && <DemoGuideDialog />}
    </>
  );
}
