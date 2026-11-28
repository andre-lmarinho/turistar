import { startOfToday } from "date-fns";
import { getTranslations } from "next-intl/server";

import { DemoGuideDialog } from "@/features/demo/components/DemoGuideDialog";
import type { UserDestination, UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";
import { DestinationsMap } from "@/modules/user/components/DestinationsMap";
import { PlannersSection } from "@/modules/user/components/PlannersSection";
import { UpcomingTripSection } from "@/modules/user/components/UpcomingTripSection";
import { buildCountrySummaries, getHighlightedPlan } from "@/modules/user/lib/dashboardModel";

interface DashboardViewProps {
  plans: UserPlannerSummary[];
  destinations: UserDestination[];
  isDemo?: boolean;
}

export async function DashboardView({ plans, destinations, isDemo = false }: DashboardViewProps) {
  const t = await getTranslations();
  const countries = buildCountrySummaries(destinations);
  const today = startOfToday();
  const highlightedPlan = getHighlightedPlan(plans, today);

  return (
    <main id="main-content" tabIndex={-1} className="min-h-[calc(100dvh-4rem)] w-full bg-background">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-5 pt-8 pb-24 sm:px-8 sm:pt-10">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
          <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
            {t("dashboardHeading")}
          </h1>
        </header>
        {highlightedPlan ? <UpcomingTripSection plan={highlightedPlan} today={today} /> : null}

        <PlannersSection plans={plans} />
        <section aria-labelledby="map-heading" className="min-w-0 space-y-4">
          <h2 id="map-heading" className="text-xl font-semibold tracking-tight">
            {t("yourTravelMap")}
          </h2>
          <DestinationsMap countries={countries} />
        </section>
        <DemoGuideDialog isDemo={isDemo} />
      </div>
    </main>
  );
}
