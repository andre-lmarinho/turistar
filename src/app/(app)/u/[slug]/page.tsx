import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getViewer } from "@/features/auth/lib/session";
import { isDemoUser } from "@/features/demo/lib/demo";
import { resetDemoIfStale } from "@/features/demo/services/resetDemoIfStale";
import { createPlanService } from "@/features/plan/services/PlanService";
import { createProfileService } from "@/features/profile/services/ProfileService";
import { pageTitle } from "@/lib/pageTitle";
import { buildLoginHref, dashboardPath } from "@/lib/urls/paths";
import { DashboardView } from "@/modules/dashboard/dashboard-view";
import { travelerToday } from "@/modules/dashboard/lib/travelerToday";
import { createSupabaseServerClient } from "@/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: pageTitle(t("dashboardTitle")) };
}

export default async function UserDashboardPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect(buildLoginHref());

  const client = createSupabaseServerClient();
  const profile = await createProfileService(client).getProfile(viewer.id);
  if (profile.slug !== slug) redirect(dashboardPath(profile.slug));

  if (isDemoUser(viewer.email)) await resetDemoIfStale();

  const { plans, destinations } = await createPlanService(client, viewer).getUserDashboard();

  const timeZone = (await headers()).get("x-vercel-ip-timezone") ?? undefined;

  return <DashboardView plans={plans} destinations={destinations} today={travelerToday(timeZone)} />;
}
