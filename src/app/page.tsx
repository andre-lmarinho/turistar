import type { Metadata } from "next";

import { redirectIfAuthenticated } from "@/features/auth/lib/session";
import { isOfficialInstance } from "@/lib/env/officialInstance";
import { resolveNextPath } from "@/lib/urls/paths";
import { SITE_URL } from "@/lib/urls/siteUrl";

import { SignupForm } from "@/modules/auth/components/SignupForm";
import { SignupShowcase } from "@/modules/auth/components/SignupShowcase/SignupShowcase";
import SeoJsonLd from "@/modules/marketing/components/SeoJsonLd";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Plan trips together, all in one place",
    template: "%s · Turistar",
  },
  description:
    "Build a day-by-day itinerary, see every stop on the map, and track the budget with your travel companions.",
  applicationName: "Turistar",
  keywords: ["travel planner", "trip planner", "itinerary", "budget travel", "map", "vacation planner"],
  category: "travel",
  publisher: "Turistar",
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "Turistar",
    title: "Turistar · Plan trips together",
    description:
      "Build a day-by-day itinerary, see every stop on the map, and track the budget with your travel companions.",
  },
  twitter: {
    card: "summary",
    title: "Turistar · Plan trips together",
    description:
      "Build a day-by-day itinerary, see every stop on the map, and track the budget with your travel companions.",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/favicon.ico",
  },
};

export default async function SignupRoute({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const nextPath = resolveNextPath(next);

  await redirectIfAuthenticated(nextPath);

  return (
    <>
      <SeoJsonLd />

      <main
        id="main-content"
        tabIndex={-1}
        className="grid min-h-dvh outline-none lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <SignupForm nextPath={nextPath} isOfficialInstance={isOfficialInstance()} />
        <SignupShowcase />
      </main>
    </>
  );
}
