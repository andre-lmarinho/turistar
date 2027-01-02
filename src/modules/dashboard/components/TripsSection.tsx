import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { formatTripDays } from "@/features/activity/lib/tripDay";
import { planPath } from "@/lib/urls/paths";
import type { DashboardTrip } from "@/modules/dashboard/lib/dashboardModel";
import { ghostStyles, interactionStyles } from "@/ui/components/button/buttonStyles";
import { ChevronDown, surfaceStyles } from "@/ui/components/display";
import { cn } from "@/ui/utils/cn";

import { TripCover } from "./TripCover";
import { TripSettingsButton } from "./TripSettingsButton";

interface TripsSectionProps {
  id: string;
  title: string;
  trips: DashboardTrip[];
  /** Keeps the section on the page when there are no trips. */
  action?: ReactNode;
  className?: string;
}

export function TripsSection({ id, title, trips, action, className }: TripsSectionProps) {
  const t = useTranslations();
  const format = useFormatter();
  if (trips.length === 0 && !action) return null;
  const alone = trips.length === 1;

  return (
    <section
      aria-labelledby={id}
      className={surfaceStyles({ className: cn("flex min-w-0 flex-col gap-3 p-4 sm:p-5", className) })}>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
        <h2 id={id} className="heading-section">
          {title}
        </h2>
        {action}
      </div>

      {trips.length === 0 ? (
        <p className="grid flex-1 place-items-center py-4 text-center text-sm text-muted-foreground">
          {t("noNextTrips")}
        </p>
      ) : (
        <ul
          className={cn(
            "-mx-2 -mb-2 grid flex-1 gap-1",
            alone ? "grid-cols-1" : "content-start grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))]"
          )}>
          {trips.map(({ plan, currentDay, inProgress }) => (
            <li key={plan.id} className="@container relative min-w-0">
              <Link
                href={planPath(plan.id)}
                className={cn(
                  interactionStyles,
                  ghostStyles,
                  "group flex h-full flex-col gap-3 rounded-lg p-2",
                  alone
                    ? "max-lg:@3xs:flex-row max-lg:@3xs:items-center max-lg:@3xs:pe-14"
                    : "@3xs:flex-row @3xs:items-center @3xs:pe-14"
                )}>
                <div
                  className={cn(
                    "relative h-24 shrink-0 overflow-hidden rounded-md bg-muted",
                    alone ? "max-lg:@3xs:size-20 lg:h-auto lg:min-h-36 lg:flex-1" : "@3xs:size-20"
                  )}>
                  <TripCover image={plan.coverImage} />
                </div>

                <div
                  className={cn(
                    "min-w-0",
                    alone
                      ? "max-lg:@3xs:flex-1 lg:flex lg:items-end lg:justify-between lg:gap-3"
                      : "@3xs:flex-1"
                  )}>
                  <div className="min-w-0">
                    <h3 className="font-heading wrap-anywhere text-lg/6.5 font-semibold tracking-tight">
                      {plan.destination}
                    </h3>

                    <p className="text-sm text-muted-foreground">
                      {formatTripDays(format, plan.startDate, plan.endDate)}
                    </p>
                  </div>

                  {inProgress ? (
                    <p className="text-sm font-medium text-success-text">{t("currentTrip")}</p>
                  ) : currentDay <= 0 ? (
                    <p className="shrink-0 text-sm text-muted-foreground tabular-nums">
                      {t.rich("tripCountdownValue", {
                        count: 1 - currentDay,
                        number: (chunks) => (
                          <span
                            className={cn(
                              "font-semibold tracking-tight text-foreground",
                              alone && "lg:text-2xl/none"
                            )}>
                            {chunks}
                          </span>
                        ),
                      })}
                    </p>
                  ) : null}
                </div>
              </Link>

              {/* Over the photo when it is on top, and at the end of the row when it is beside the text. */}
              <TripSettingsButton
                plan={plan}
                className={cn(
                  "absolute inset-e-3 top-3 size-11 rounded-full bg-backdrop text-white hover:bg-backdrop",
                  alone
                    ? "max-lg:@3xs:inset-e-1 max-lg:@3xs:top-1/2 max-lg:@3xs:-translate-y-1/2 max-lg:@3xs:bg-transparent max-lg:@3xs:text-muted-foreground max-lg:@3xs:hover:bg-interactive-hover"
                    : "@3xs:inset-e-1 @3xs:top-1/2 @3xs:-translate-y-1/2 @3xs:bg-transparent @3xs:text-muted-foreground @3xs:hover:bg-interactive-hover"
                )}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** How many past trips stay in view. The rest fold away, so the section keeps its size over the years. */
const RECENT_TRIPS = 3;

export function PreviousTrips({ trips }: { trips: DashboardTrip[] }) {
  const t = useTranslations();
  if (trips.length === 0) return null;
  // One trip left over takes no more room than the control that would hide it.
  const inView = trips.length === RECENT_TRIPS + 1 ? trips.length : RECENT_TRIPS;
  const older = trips.slice(inView);

  return (
    <section aria-labelledby="previous-trips" className="min-w-0 space-y-3">
      <h2 id="previous-trips" className="text-sm font-medium text-muted-foreground">
        {t("previousTrips")}
      </h2>

      <PreviousTripsList trips={trips.slice(0, inView)} />

      {older.length > 0 ? (
        <details className="group/more">
          <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-1 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
            {t("morePreviousTrips", { count: older.length })}
            <ChevronDown
              aria-hidden="true"
              className="size-4 group-open/more:rotate-180 motion-safe:transition-transform"
            />
          </summary>
          <div className="pt-2">
            <PreviousTripsList trips={older} />
          </div>
        </details>
      ) : null}
    </section>
  );
}

function PreviousTripsList({ trips }: { trips: DashboardTrip[] }) {
  const format = useFormatter();

  return (
    <ul className="grid gap-2 md:grid-cols-3">
      {trips.map(({ plan }) => (
        <li key={plan.id} className="relative min-w-0">
          <Link
            href={planPath(plan.id)}
            className={surfaceStyles({
              interactive: true,
              className: "group flex h-full min-h-14 items-center gap-3 p-2 pe-14",
            })}>
            <div className="relative size-10 shrink-0 overflow-hidden rounded-md bg-muted">
              <TripCover image={plan.coverImage} />
            </div>
            <div className="min-w-0">
              <h3 className="wrap-anywhere text-sm font-medium">{plan.destination}</h3>
              <p className="text-xs text-muted-foreground">
                {formatTripDays(format, plan.startDate, plan.endDate)}
              </p>
            </div>
          </Link>
          <TripSettingsButton
            plan={plan}
            className="absolute inset-e-1.5 top-1/2 size-11 -translate-y-1/2 rounded-full text-muted-foreground"
          />
        </li>
      ))}
    </ul>
  );
}
