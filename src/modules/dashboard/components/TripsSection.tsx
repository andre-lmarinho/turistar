import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { formatTripDays } from "@/features/activity/lib/tripDay";
import { planPath } from "@/lib/urls/paths";
import type { DashboardTrip } from "@/modules/dashboard/lib/dashboardModel";
import { ChevronRight, surfaceStyles } from "@/ui/components/display";
import { cn } from "@/ui/utils/cn";

import { TripCover } from "./TripCover";

interface TripsSectionProps {
  id: string;
  title: string;
  trips: DashboardTrip[];
  /** Keeps the section on the page when there are no trips. */
  action?: ReactNode;
}

export function TripsSection({ id, title, trips, action }: TripsSectionProps) {
  const t = useTranslations();
  const format = useFormatter();
  if (trips.length === 0 && !action) return null;

  return (
    // Two short sections share a row. A longer one, or one alone, takes the full width.
    <section
      aria-labelledby={id}
      className={cn("min-w-0 space-y-3 lg:only:col-span-2", trips.length > 2 && "lg:col-span-2")}>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 id={id} className="heading-section">
          {title}
        </h2>
        {action}
      </div>

      {trips.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noNextTrips")}</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,22rem),1fr))] gap-3">
          {trips.map(({ plan, currentDay, inProgress }) => (
            <li key={plan.id} className="@container min-w-0">
              <Link
                href={planPath(plan.id)}
                className={surfaceStyles({
                  interactive: true,
                  className: "group flex h-full min-h-24 overflow-hidden @md:min-h-28",
                })}>
                <div className="relative w-24 shrink-0 overflow-hidden bg-muted @md:w-42">
                  <TripCover image={plan.coverImage} />
                </div>

                <div className="flex min-w-0 flex-1 flex-col justify-center gap-x-4 px-4 py-3 @md:flex-row @md:items-center @md:px-5">
                  <div className="min-w-0 @md:flex-1">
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
                    <p className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                      {t.rich("tripCountdownValue", {
                        count: 1 - currentDay,
                        number: (chunks) => (
                          <span className="text-lg font-semibold tracking-tight text-foreground @md:text-2xl">
                            {chunks}
                          </span>
                        ),
                      })}
                    </p>
                  ) : null}
                </div>

                <ChevronRight
                  aria-hidden="true"
                  className="me-4 size-4 shrink-0 self-center text-muted-foreground group-hover:text-foreground"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
