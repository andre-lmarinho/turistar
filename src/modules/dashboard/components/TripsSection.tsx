import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { planPath } from "@/lib/urls/paths";
import type { DashboardTrip } from "@/modules/dashboard/lib/dashboardModel";
import { ChevronRight, surfaceStyles } from "@/ui/components/display";

import { TripCover } from "./TripCover";

interface TripsSectionProps {
  id: string;
  title: string;
  trips: DashboardTrip[];
}

export function TripsSection({ id, title, trips }: TripsSectionProps) {
  const t = useTranslations();
  const format = useFormatter();
  if (trips.length === 0) return null;

  return (
    <section aria-labelledby={id} className="min-w-0 space-y-4">
      <h2 id={id} className="heading-section">
        {title}
      </h2>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {trips.map(({ plan, start, end, dayCount, inProgress }) => {
          const dates =
            dayCount !== null && start && end
              ? format.dateTimeRange(start, end, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })
              : t("tbd");

          return (
            <li key={plan.id} className="min-w-0">
              <Link
                href={planPath(plan.id)}
                className={surfaceStyles({
                  interactive: true,
                  className: "group flex h-full overflow-hidden sm:flex-col",
                })}>
                <div className="relative w-24 shrink-0 overflow-hidden bg-muted sm:aspect-video sm:w-full">
                  <TripCover image={plan.coverImage} />
                </div>

                <div className="flex min-w-0 flex-1 items-center gap-3 p-3 sm:p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="wrap-anywhere text-base/6 font-semibold">
                      {plan.destination ?? plan.title}
                    </h3>

                    <p className="text-xs text-muted-foreground">{dates}</p>

                    {inProgress ? (
                      <p className="text-xs font-medium text-success-text">{t("currentTrip")}</p>
                    ) : null}
                  </div>

                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground rtl:rotate-180"
                  />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
