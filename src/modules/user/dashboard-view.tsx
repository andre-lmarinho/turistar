import { getTranslations } from "next-intl/server";

import { DemoGuideDialog } from "@/features/demo/components/DemoGuideDialog";
import type { UserDestination, UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";
import { CreateTripDialog, CreateTripDialogTrigger } from "@/modules/user/components/CreateTripDialog";
import { HighlightedTrip } from "@/modules/user/components/HighlightedTrip";
import { TravelMap } from "@/modules/user/components/TravelMap";
import { TripsSection } from "@/modules/user/components/TripsSection";
import { buildCountrySummaries } from "@/modules/user/lib/dashboardModel";
import { Plus } from "@/ui/components/icon";

interface DashboardViewProps {
  plans: UserPlannerSummary[];
  destinations: UserDestination[];
  isDemo?: boolean;
}

export async function DashboardView({ plans, destinations, isDemo = false }: DashboardViewProps) {
  const t = await getTranslations();

  return (
    <main id="main-content" tabIndex={-1} className="min-h-[calc(100dvh-4rem)] w-full bg-background">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-5 pt-8 pb-24 sm:px-8 sm:pt-10">
        <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          {t("dashboardHeading")}
        </h1>

        <HighlightedTrip plans={plans} />

        <TripsSection plans={plans} />

        <section aria-labelledby="map-heading" className="min-w-0 space-y-4">
          <h2 id="map-heading" className="text-xl font-semibold tracking-tight">
            {t("yourTravelMap")}
          </h2>
          <TravelMap countries={buildCountrySummaries(destinations)} />
        </section>

        <CreateTripDialogTrigger
          id="create-trip-floating-trigger"
          data-testid="create-trip-trigger"
          className="fixed right-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-30 inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-lg transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none sm:right-8">
          <Plus className="size-5 shrink-0" aria-hidden="true" />
          {t("createTrip")}
        </CreateTripDialogTrigger>

        <CreateTripDialog />
        <DemoGuideDialog isDemo={isDemo} />
      </div>
    </main>
  );
}
