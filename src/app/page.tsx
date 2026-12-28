import type { Metadata } from "next";

import { redirectIfAuthenticated } from "@/features/auth/lib/session";
import { createMembersService } from "@/features/members/services/MembersService";
import { isOfficialInstance } from "@/lib/env/officialInstance";
import { readInviteToken, resolveNextPath } from "@/lib/urls/paths";
import { SITE_URL } from "@/lib/urls/siteUrl";

import { SignupView } from "@/modules/auth/signup-view";
import SeoJsonLd from "@/modules/marketing/components/SeoJsonLd";
import { createSupabaseServerClient } from "@/supabase/server";

export const metadata: Metadata = {
  title: "Plan trips together, all in one place",
  description:
    "Build a day-by-day itinerary, see every stop on the map, and track the budget with your travel companions.",
  keywords: ["travel planner", "trip planner", "itinerary", "budget travel", "map", "vacation planner"],
  category: "travel",
  publisher: "Turistar",
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "Turistar",
    title: "Turistar · Plan trips together",
  },
};

export default async function SignupRoute({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const nextPath = resolveNextPath(next);

  await redirectIfAuthenticated(nextPath);

  const inviteToken = readInviteToken(nextPath);
  const invite = inviteToken
    ? await createMembersService(createSupabaseServerClient()).getInvite(inviteToken)
    : null;

  return (
    <>
      <SeoJsonLd />

      <SignupView nextPath={nextPath} isOfficialInstance={isOfficialInstance()} inviteTitle={invite?.title} />
    </>
  );
}
