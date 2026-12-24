import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { userAgent } from "next/server";
import { getTranslations } from "next-intl/server";

import { getViewer } from "@/features/auth/lib/session";
import { DEMO_TRIP_ID, isDemoUser } from "@/features/demo/lib/demo";
import { resetDemoIfStale } from "@/features/demo/services/resetDemoIfStale";
import { PlanRepository } from "@/features/plan/repositories/PlanRepository";
import { HOME_PATH, planPath } from "@/lib/urls/paths";
import { DemoView } from "@/modules/auth/demo-view";
import { createSupabaseServerClient } from "@/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("demoTitle"), robots: { index: false } };
}

// Browsers send Sec-Fetch-User only when a person starts the navigation, and Sec-Purpose on a prefetch.
// shortcut: a crawler that fakes both a person's headers and user agent still gets in; drop autoStart if that happens.
async function openedByPerson(): Promise<boolean> {
  const requestHeaders = await headers();
  const { ua, isBot } = userAgent({ headers: requestHeaders });
  return (
    requestHeaders.get("sec-fetch-user") === "?1" &&
    !requestHeaders.has("sec-purpose") &&
    !isBot &&
    // Next.js lists only the best-known crawlers.
    !/bot|crawl|spider|headless/i.test(ua)
  );
}

/** Never signs anyone in while it renders: DemoView does that in the browser, then refreshes this page. */
export default async function DemoRoute() {
  const viewer = await getViewer();
  if (!viewer) return <DemoView key="signed-out" status="signed-out" autoStart={await openedByPerson()} />;
  if (!isDemoUser(viewer.email)) return <DemoView key="own-account" status="own-account" />;

  await resetDemoIfStale();

  const trip = await new PlanRepository(createSupabaseServerClient())
    .fetchPlanIdentity(DEMO_TRIP_ID)
    .catch((error: unknown) => {
      console.error("Failed to load the demo trip", { planId: DEMO_TRIP_ID, error });
      return null;
    });
  // Any visitor can delete the trip, and it stays gone until the next reset. The dashboard works without it.
  redirect(trip ? planPath(trip.id) : HOME_PATH);
}
