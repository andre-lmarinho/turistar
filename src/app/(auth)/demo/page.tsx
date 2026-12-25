import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { getViewer } from "@/features/auth/lib/session";
import { DEMO_TRIP_ID, isDemoUser } from "@/features/demo/lib/demo";
import { resetDemoIfStale } from "@/features/demo/services/resetDemoIfStale";
import { PlanRepository } from "@/features/plan/repositories/PlanRepository";
import { isOfficialInstance } from "@/lib/env/officialInstance";
import { HOME_PATH, planPath } from "@/lib/urls/paths";
import { DemoView } from "@/modules/auth/demo-view";
import { createSupabaseServerClient } from "@/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("demoTitle"), robots: { index: false } };
}

/** Never signs anyone in while it renders: DemoView does that in the browser, then refreshes this page. */
export default async function DemoRoute() {
  if (!isOfficialInstance()) notFound();

  const viewer = await getViewer();
  if (!viewer || !isDemoUser(viewer.email)) return <DemoView ownAccount={viewer !== null} />;

  await resetDemoIfStale();

  const trip = await new PlanRepository(createSupabaseServerClient()).fetchPlanIdentity(DEMO_TRIP_ID);
  // Any visitor can delete the trip, and it stays gone until the next reset. The dashboard works without it.
  redirect(trip ? planPath(trip.id) : HOME_PATH);
}
