import { parseISO, startOfToday } from "date-fns";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import { DEFAULT_PLAN_COVER_IMAGE } from "@/features/plan/config";
import type { UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";
import { isPlanInProgress } from "@/modules/user/lib/dashboardModel";
import { ChevronRight } from "@/ui/components/display";

interface TripsSectionProps {
  plans: UserPlannerSummary[];
  today?: Date;
}

const statusOrder = {
  currentTrip: 0,
  upcomingTrip: 1,
  pastTrip: 2,
  tbd: 3,
} as const;

type TripStatus = keyof typeof statusOrder;

export async function TripsSection({ plans, today = startOfToday() }: TripsSectionProps) {
  if (plans.length === 0) return null;

  const [t, format] = await Promise.all([getTranslations(), getFormatter()]);

  const trips = plans
    .map((plan) => {
      const start = parseISO(plan.startDate ?? "");
      const end = parseISO(plan.endDate ?? "");
      const validRange = end >= start;

      const status: TripStatus = !validRange
        ? "tbd"
        : isPlanInProgress(start, end, today)
          ? "currentTrip"
          : start > today
            ? "upcomingTrip"
            : "pastTrip";

      const sortDate = !validRange ? 0 : status === "pastTrip" ? -end.getTime() : start.getTime();

      return { plan, start, end, validRange, status, sortDate };
    })
    .sort((a, b) => statusOrder[a.status] - statusOrder[b.status] || a.sortDate - b.sortDate);

  return (
    <section aria-labelledby="trips-heading" className="min-w-0 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="trips-heading" className="text-xl font-semibold tracking-tight">
          {t("yourTrips")}
        </h2>

        <p className="text-sm text-muted-foreground">{t("tripCount", { count: plans.length })}</p>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {trips.map(({ plan, start, end, validRange, status }) => {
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
                className="group flex h-full overflow-hidden rounded-xl border bg-card transition-colors hover:bg-interactive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none sm:flex-col">
                <div className="relative w-24 shrink-0 overflow-hidden bg-muted sm:aspect-video sm:w-full">
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-cover bg-center motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
                    style={{ backgroundImage }}
                  />
                </div>

                <div className="flex min-w-0 flex-1 items-center gap-3 p-3 sm:p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="wrap-break-word font-semibold tracking-tight">
                      {plan.destination ?? plan.title}
                    </h3>

                    <p className="text-xs text-muted-foreground">{dates}</p>

                    {status !== "tbd" && (
                      <p
                        className={
                          status === "currentTrip"
                            ? "text-xs font-medium text-emerald-700 dark:text-emerald-400"
                            : "text-xs text-muted-foreground"
                        }>
                        {t(status)}
                      </p>
                    )}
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
