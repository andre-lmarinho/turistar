import { differenceInCalendarDays, isValid, parseISO, startOfToday } from "date-fns";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import { DEFAULT_PLAN_COVER_IMAGE } from "@/features/plan/config";
import type { UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";
import { getHighlightedPlan, isPlanInProgress } from "@/modules/user/lib/dashboardModel";
import { Calendar, ChevronRight, Plus } from "@/ui/components/display";
import { cn } from "@/ui/utils/cn";

import { CreateTripDialogTrigger } from "./CreateTripDialog";

type Translator = Awaited<ReturnType<typeof getTranslations>>;
type Formatter = Awaited<ReturnType<typeof getFormatter>>;

interface HighlightedTripProps {
  plans: UserPlannerSummary[];
  today?: Date;
}

export async function HighlightedTrip({ plans, today = startOfToday() }: HighlightedTripProps) {
  const [t, format] = await Promise.all([getTranslations(), getFormatter()]);
  const plan = getHighlightedPlan(plans, today);

  if (!plan) {
    return (
      <section
        aria-labelledby="highlighted-trip-heading"
        className="flex min-h-72 flex-col items-center justify-center gap-6 rounded-2xl border bg-card p-6 text-center sm:p-8">
        <div className="max-w-md space-y-3">
          <h2
            id="highlighted-trip-heading"
            className="text-balance text-3xl font-semibold tracking-tight lg:text-4xl">
            {t("nextAdventureHeading")}
          </h2>

          <p className="text-pretty text-muted-foreground">{t("nextAdventureDescription")}</p>
        </div>

        <CreateTripDialogTrigger
          id="create-trip-highlight-trigger"
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none">
          <Plus className="size-5 shrink-0" aria-hidden="true" />
          {t("createTrip")}
        </CreateTripDialogTrigger>
      </section>
    );
  }

  const start = parseISO(plan.startDate ?? "");
  const end = parseISO(plan.endDate ?? "");
  const inProgress = isPlanInProgress(start, end, today);
  const totalDays = end >= start ? differenceInCalendarDays(end, start) + 1 : null;

  const dateLabel = (date: Date) =>
    isValid(date) ? format.dateTime(date, { month: "short", day: "numeric" }) : t("tbd");

  const coverImage = plan.coverImage ?? DEFAULT_PLAN_COVER_IMAGE;
  const backgroundImage = `url("${coverImage.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}")`;

  return (
    <section aria-labelledby="highlighted-trip-heading">
      <Link
        href={`/p/${plan.id}`}
        className="group grid overflow-hidden rounded-2xl border bg-card transition-colors hover:bg-interactive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none md:grid-cols-2">
        <div className="relative aspect-16/10 overflow-hidden bg-muted md:aspect-auto md:min-h-72">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
            style={{ backgroundImage }}
          />

          <p className="absolute inset-s-4 top-4 flex items-center gap-2 rounded-full bg-black/65 px-3 py-1.5 text-sm font-medium text-white backdrop-blur-sm">
            {inProgress ? (
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-emerald-500" />
            ) : (
              <Calendar aria-hidden="true" className="size-4 shrink-0" />
            )}

            {t(inProgress ? "currentTrip" : "nextTrip")}
          </p>
        </div>

        <div className="flex min-w-0 flex-col justify-center gap-5 p-5 sm:p-6 lg:p-8">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <h2
                id="highlighted-trip-heading"
                className="wrap-break-word text-3xl font-semibold tracking-tight lg:text-4xl">
                {plan.destination ?? plan.title}
              </h2>

              <p className="text-sm text-muted-foreground">
                {dateLabel(start)} – {dateLabel(end)}
              </p>
            </div>

            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground group-focus-visible:bg-primary group-focus-visible:text-primary-foreground motion-reduce:transition-none">
              <ChevronRight className="size-5 rtl:rotate-180" />
            </span>
          </div>

          <div className="border-t pt-5">
            {inProgress && totalDays !== null ? (
              <CurrentTripDetails
                currentDay={differenceInCalendarDays(today, start) + 1}
                totalDays={totalDays}
                t={t}
                format={format}
              />
            ) : (
              <UpcomingTripDetails
                daysAway={Math.max(0, differenceInCalendarDays(start, today))}
                totalDays={totalDays}
                t={t}
              />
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
  const formatDay = (day: number) =>
    format.number(day, {
      minimumIntegerDigits: 2,
      useGrouping: false,
    });

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">{t("tripDayLabel")}</p>

        <p className="sr-only">{t("tripDayPosition", { day: currentDay, total: totalDays })}</p>

        <div aria-hidden="true" className="flex items-baseline gap-2 tabular-nums">
          <span className="text-5xl font-semibold tracking-tight lg:text-6xl">{formatDay(currentDay)}</span>

          <span className="text-2xl font-medium text-muted-foreground">/ {formatDay(totalDays)}</span>
        </div>
      </div>

      {totalDays <= 12 ? (
        <div
          aria-hidden="true"
          className="flex gap-1.5 text-center text-xs text-muted-foreground tabular-nums">
          {Array.from({ length: totalDays }, (_, index) => {
            const day = index + 1;
            const isCurrent = day === currentDay;

            return (
              <div key={day} className="min-w-0 flex-1 space-y-1.5">
                <div
                  className={cn(
                    "h-2 rounded-sm",
                    day < currentDay && "bg-primary/40",
                    isCurrent && "bg-primary",
                    day > currentDay && "bg-muted-foreground/15"
                  )}
                />

                <p className={isCurrent ? "font-semibold text-foreground" : undefined}>{formatDay(day)}</p>
              </div>
            );
          })}
        </div>
      ) : (
        <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted-foreground/15">
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: `${(currentDay / totalDays) * 100}%` }}
          />
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        {t("tripDaysRemaining", { count: totalDays - currentDay })}
      </p>
    </div>
  );
}

interface UpcomingTripDetailsProps {
  daysAway: number;
  totalDays: number | null;
  t: Translator;
}

function UpcomingTripDetails({ daysAway, totalDays, t }: UpcomingTripDetailsProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">{t("tripCountdownLabel")}</p>

        <p className="text-2xl font-medium text-muted-foreground tabular-nums">
          {t.rich("tripCountdownValue", {
            count: daysAway,
            number: (chunks) => (
              <span className="text-5xl font-semibold tracking-tight text-foreground lg:text-6xl">
                {chunks}
              </span>
            ),
          })}
        </p>

        <p className="text-sm text-muted-foreground">{t("tripCountdownDescription")}</p>
      </div>

      <p className="text-sm text-muted-foreground">
        {totalDays !== null ? t("tripDuration", { count: totalDays }) : t("tbd")}
      </p>
    </div>
  );
}
