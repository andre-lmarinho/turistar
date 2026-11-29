import { differenceInCalendarDays, isValid, parseISO, startOfToday } from "date-fns";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import { DEFAULT_PLAN_COVER_IMAGE } from "@/features/plan/config";
import type { UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";
import { isPlanInProgress } from "@/modules/user/lib/dashboardModel";
import { Calendar, ChevronRight } from "@/ui/components/icon";
import { cn } from "@/ui/utils/cn";

type Translator = Awaited<ReturnType<typeof getTranslations>>;
type Formatter = Awaited<ReturnType<typeof getFormatter>>;

interface HighlightedTripProps {
  plan: UserPlannerSummary;
  today?: Date;
}

export async function HighlightedTrip({ plan, today = startOfToday() }: HighlightedTripProps) {
  const [t, format] = await Promise.all([getTranslations(), getFormatter()]);

  const start = parseISO(plan.startDate ?? "");
  const end = parseISO(plan.endDate ?? "");

  const inProgress = isPlanInProgress(start, end, today);

  const totalDays =
    isValid(start) && isValid(end) && end >= start ? differenceInCalendarDays(end, start) + 1 : null;

  const currentDay = differenceInCalendarDays(today, start) + 1;

  const daysAway = isValid(start) ? Math.max(0, differenceInCalendarDays(start, today)) : null;

  const dateLabel = (date: Date) =>
    isValid(date) ? format.dateTime(date, { month: "short", day: "numeric" }) : t("tbd");

  const coverImage = plan.coverImage ?? DEFAULT_PLAN_COVER_IMAGE;
  const backgroundImage = `url("${coverImage.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}")`;

  return (
    <section aria-labelledby="highlighted-trip-heading">
      <Link
        href={`/p/${plan.id}`}
        className="group grid overflow-hidden rounded-2xl border bg-card transition-colors hover:bg-interactive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none md:grid-cols-2">
        <div className="relative aspect-[16/10] overflow-hidden bg-muted md:aspect-auto md:min-h-72">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
            style={{ backgroundImage }}
          />
        </div>

        <div className="flex min-w-0 flex-col justify-center gap-5 p-5 sm:p-6 lg:p-8">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-medium">
              {inProgress ? (
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-emerald-500" />
              ) : (
                <Calendar aria-hidden="true" className="size-4 text-muted-foreground" />
              )}

              {t(inProgress ? "currentTrip" : "nextTrip")}
            </p>

            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground group-focus-visible:bg-primary group-focus-visible:text-primary-foreground motion-reduce:transition-none">
              <ChevronRight className="size-5 rtl:rotate-180" />
            </span>
          </div>

          <div className="space-y-1">
            <h2
              id="highlighted-trip-heading"
              className="wrap-break-word text-3xl font-semibold tracking-tight lg:text-4xl">
              {plan.destination ?? plan.title}
            </h2>

            <p className="text-sm text-muted-foreground">
              {dateLabel(start)} – {dateLabel(end)}
            </p>
          </div>

          <div className="border-t pt-5">
            {inProgress && totalDays !== null ? (
              <CurrentTripDetails currentDay={currentDay} totalDays={totalDays} t={t} format={format} />
            ) : (
              <UpcomingTripDetails daysAway={daysAway} totalDays={totalDays} t={t} />
            )}
          </div>
        </div>
      </Link>
    </section>
  );
}

interface CurrentTripDetailsProps {
  currentDay: number;
  totalDays: number;
  t: Translator;
  format: Formatter;
}

function CurrentTripDetails({ currentDay, totalDays, t, format }: CurrentTripDetailsProps) {
  const remaining = totalDays - currentDay;

  const formatDay = (day: number) =>
    format.number(day, {
      minimumIntegerDigits: 2,
      useGrouping: false,
    });

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">{t("tripDayLabel")}</p>

        <p className="sr-only">
          {t("tripDayPosition", {
            day: currentDay,
            total: totalDays,
          })}
        </p>

        <div aria-hidden="true" className="flex items-baseline gap-2">
          <span className="text-5xl font-semibold tracking-tight tabular-nums lg:text-6xl">
            {formatDay(currentDay)}
          </span>

          <span className="text-2xl font-medium text-muted-foreground tabular-nums">
            / {formatDay(totalDays)}
          </span>
        </div>
      </div>

      {totalDays <= 12 ? (
        <div aria-hidden="true" className="flex gap-1.5">
          {Array.from({ length: totalDays }, (_, index) => {
            const day = index + 1;

            return (
              <div key={day} className="min-w-0 flex-1 space-y-1.5">
                <div
                  className={cn(
                    "h-2 rounded-sm",
                    day < currentDay && "bg-primary/40",
                    day === currentDay && "bg-primary",
                    day > currentDay && "bg-muted-foreground/15"
                  )}
                />

                <p
                  className={cn(
                    "text-center text-xs tabular-nums",
                    day === currentDay ? "font-semibold text-foreground" : "text-muted-foreground"
                  )}>
                  {formatDay(day)}
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted-foreground/15">
          <div
            className="h-full rounded-full bg-primary"
            style={{
              width: `${(currentDay / totalDays) * 100}%`,
            }}
          />
        </div>
      )}

      <p className="text-sm text-muted-foreground">{t("tripDaysRemaining", { count: remaining })}</p>
    </div>
  );
}

interface UpcomingTripDetailsProps {
  daysAway: number | null;
  totalDays: number | null;
  t: Translator;
}

function UpcomingTripDetails({ daysAway, totalDays, t }: UpcomingTripDetailsProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">{t("tripCountdownLabel")}</p>

        <p className="text-2xl font-medium text-muted-foreground">
          {daysAway !== null
            ? t.rich("tripCountdownValue", {
                count: daysAway,
                number: (chunks) => (
                  <span className="text-5xl font-semibold tracking-tight text-foreground tabular-nums lg:text-6xl">
                    {chunks}
                  </span>
                ),
              })
            : t("tbd")}
        </p>

        <p className="text-sm text-muted-foreground">{t("tripCountdownDescription")}</p>
      </div>

      <div className="flex items-center gap-3 border-t pt-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary">
          <Calendar aria-hidden="true" className="size-5 text-secondary-foreground" />
        </span>

        <dl>
          <dt className="text-xs text-muted-foreground">{t("duration")}</dt>

          <dd className="text-sm font-semibold">
            {totalDays !== null ? t("dayCount", { count: totalDays }) : t("tbd")}
          </dd>
        </dl>
      </div>
    </div>
  );
}
