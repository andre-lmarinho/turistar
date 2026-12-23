import { redirect } from "next/navigation";

import { getViewer } from "@/features/auth/lib/session";
import { createProfileService } from "@/features/profile/services/ProfileService";
import { buildLoginHref, dashboardPath } from "@/lib/urls/paths";
import { createSupabaseServerClient } from "@/supabase/server";

export default async function HomePage() {
  const viewer = await getViewer();
  if (!viewer) redirect(buildLoginHref());

  const { slug } = await createProfileService(createSupabaseServerClient()).getProfile(viewer.id);
  redirect(dashboardPath(slug));
}
