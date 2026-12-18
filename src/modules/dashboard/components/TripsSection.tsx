import { parseISO, startOfToday } from "date-fns";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import { DEFAULT_PLAN_COVER_IMAGE } from "@/features/plan/lib/coverImage";
import type { UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";
import { getHighlightedPlan, isPlanInProgress } from "@/modules/dashboard/lib/dashboardModel";
import { ChevronRight, surfaceStyles } from "@/ui/components/display";

interface TripsSectionProps {
  plans: UserPlannerSummary[];
  today?: Date;
}

/** Lists the trips that the highlighted card does not show. */
export async function TripsSection({ plans, today = startOfToday() }: TripsSectionProps) {
  const highlighted = getHighlightedPlan(plans, today);
  const trips = plans
    .filter((plan) => plan !== highlighted)
    .map((plan) => {
      const start = parseISO(plan.startDate ?? "");
      const end = parseISO(plan.endDate ?? "");
      return { plan, start, end, validRange: end >= start };
    });
  if (trips.length === 0) return null;

  const [t, format] = await Promise.all([getTranslations(), getFormatter()]);
  // Trips without valid dates are still to be planned, so they go after the dated ones.
  const next = trips
    .filter(({ validRange, end }) => !validRange || end >= today)
    .sort(
      (a, b) =>
        Number(b.validRange) - Number(a.validRange) ||
        (a.validRange ? a.start.getTime() - b.start.getTime() : 0)
    );
  const previous = trips
    .filter(({ validRange, end }) => validRange && end < today)
    .sort((a, b) => b.end.getTime() - a.end.getTime());

  return (
    <>
      {next.length > 0 ? (
        <TripGroup id="next-trips" title={t("nextTrips")} trips={next} today={today} t={t} format={format} />
      ) : null}
      {previous.length > 0 ? (
        <TripGroup
          id="previous-trips"
          title={t("previousTrips")}
          trips={previous}
          today={today}
          t={t}
          format={format}
        />
      ) : null}
    </>
  );
}

interface TripGroupProps {
  id: string;
  title: string;
  trips: { plan: UserPlannerSummary; start: Date; end: Date; validRange: boolean }[];
  today: Date;
  t: Awaited<ReturnType<typeof getTranslations>>;
  format: Awaited<ReturnType<typeof getFormatter>>;
}

function TripGroup({ id, title, trips, today, t, format }: TripGroupProps) {
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-4">
      <h2 id={id} className="heading-section">
        {title}
      </h2>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {trips.map(({ plan, start, end, validRange }) => {
          const coverImage = plan.coverImage ?? DEFAULT_PLAN_COVER_IMAGE;
          const backgroundImage = `url("${coverImage.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}")`;

          const dates = validRange
            ? format.dateTimeRange(start, end, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })
            : t("tbd");

          return (
            <li key={plan.id} className="min-w-0">
              <Link
                href={`/p/${plan.id}`}
                className={surfaceStyles({
                  interactive: true,
                  className: "group flex h-full overflow-hidden sm:flex-col",
                })}>
                <div className="relative w-24 shrink-0 overflow-hidden bg-muted sm:aspect-video sm:w-full">
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-cover bg-center motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
                    style={{ backgroundImage }}
                  />
                </div>

                <div className="flex min-w-0 flex-1 items-center gap-3 p-3 sm:p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="wrap-anywhere text-base/6 font-semibold">
                      {plan.destination ?? plan.title}
                    </h3>

                    <p className="text-xs text-muted-foreground">{dates}</p>

                    {validRange && isPlanInProgress(start, end, today) ? (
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
