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
      className="outline-none mx-auto flex w-full max-w-7xl flex-col gap-8 px-5 pt-8 pb-16 sm:px-8 sm:pt-10">
      <h1 className="sr-only">{t("dashboardHeading")}</h1>

      <HighlightedTrip trip={highlighted} />
      {highlighted?.inProgress ? <KeepTrip planId={highlighted.plan.id} /> : null}
      <div className="grid gap-x-4 gap-y-8 lg:grid-cols-2">
        <TripsSection
          id="next-trips"
          title={t("nextTrips")}
          trips={next}
          // Without a highlighted trip, the first card already offers this action.
          action={
            highlighted ? (
              <CreateTripDialogTrigger
                render={<Button icon="Plus" variant="accent" />}
                id="create-trip-next-trigger"
                data-testid="create-trip-trigger"
                className="min-h-11 shrink-0 px-4">
                {t("createTrip")}
              </CreateTripDialogTrigger>
            ) : null
          }
        />
        <TripsSection id="previous-trips" title={t("previousTrips")} trips={previous} />
      </div>
      <TravelMap destinations={destinations} />

      <CreateTripDialog />
    </main>
  );
}
