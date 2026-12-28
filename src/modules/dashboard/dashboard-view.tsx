import { getTranslations } from "next-intl/server";
import type { UserDestination, UserPlannerSummary } from "@/features/plan/types";
import { CreateTripDialog, CreateTripDialogTrigger } from "@/modules/dashboard/components/CreateTripDialog";
import { HighlightedTrip } from "@/modules/dashboard/components/HighlightedTrip";
import { TravelMap } from "@/modules/dashboard/components/TravelMap/TravelMap";
import { TripsSection } from "@/modules/dashboard/components/TripsSection";
import { arrangeTrips } from "@/modules/dashboard/lib/dashboardModel";
import { KeepTrip } from "@/modules/shell/components/KeepTrip";
import { Button } from "@/ui/components/button";

interface DashboardViewProps {
  plans: UserPlannerSummary[];
  destinations: UserDestination[];
  /** A day ID, in the time zone of the traveler. */
  today: string;
}

export async function DashboardView({ plans, destinations, today }: DashboardViewProps) {
  const t = await getTranslations();
  const { highlighted, next, previous } = arrangeTrips(plans, today);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="outline-none mx-auto flex w-full max-w-7xl flex-col gap-8 px-5 pt-8 pb-24 sm:px-8 sm:pt-10">
      <h1 className="sr-only">{t("dashboardHeading")}</h1>

      <HighlightedTrip trip={highlighted} />
      {highlighted?.inProgress ? <KeepTrip planId={highlighted.plan.id} /> : null}
      <TripsSection id="next-trips" title={t("nextTrips")} trips={next} />
      <TripsSection id="previous-trips" title={t("previousTrips")} trips={previous} />
      <TravelMap destinations={destinations} />

      {/* Without a highlighted trip, the first card already offers this action. */}
      {highlighted ? (
        <CreateTripDialogTrigger
          render={<Button icon="Plus" />}
          id="create-trip-floating-trigger"
          data-testid="create-trip-trigger"
          className="fixed right-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] sm:right-8">
          {t("createTrip")}
        </CreateTripDialogTrigger>
      ) : null}

      <CreateTripDialog />
    </main>
  );
}
