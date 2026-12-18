import { differenceInCalendarDays, isValid, parseISO, startOfToday } from "date-fns";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { DEFAULT_PLAN_COVER_IMAGE } from "@/features/plan/lib/coverImage";
import type { UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";
import { getHighlightedPlan, isPlanInProgress } from "@/modules/dashboard/lib/dashboardModel";
import { Button } from "@/ui/components/button";
import { Calendar, ChevronRight, surfaceStyles } from "@/ui/components/display";
import { cn } from "@/ui/utils/cn";

import { CreateTripDialogTrigger } from "./CreateTripDialog";

type Translator = Awaited<ReturnType<typeof getTranslations>>;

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
        className={surfaceStyles({
          className: "flex min-h-72 flex-col items-center justify-center gap-6 p-6 text-center sm:p-8",
        })}>
        <div className="max-w-md space-y-3">
          <h2
            id="highlighted-trip-heading"
            className="font-heading text-balance text-3xl/tight font-semibold tracking-tight lg:text-4xl/tight">
            {t("nextAdventureHeading")}
          </h2>

          <p className="text-pretty text-base/7 text-muted-foreground">{t("nextAdventureDescription")}</p>
        </div>

        <CreateTripDialogTrigger
          render={<Button icon="Plus" />}
          id="create-trip-highlight-trigger"
          data-testid="create-trip-trigger">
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
        className={surfaceStyles({
          interactive: true,
          className: "group grid overflow-hidden md:grid-cols-2",
        })}>
        <div className="relative aspect-16/10 overflow-hidden bg-muted md:aspect-auto md:min-h-72">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
            style={{ backgroundImage }}
          />

          <p className="absolute inset-s-4 top-4 flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-full bg-backdrop px-3 py-1.5 text-sm font-medium text-white">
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
                className="font-heading wrap-anywhere text-balance text-3xl/tight font-semibold tracking-tight lg:text-4xl/tight">
                {plan.destination ?? plan.title}
              </h2>

              <p className="text-sm text-muted-foreground">
                {dateLabel(start)} – {dateLabel(end)}
                {totalDays !== null ? ` · ${t("dayCount", { count: totalDays })}` : null}
              </p>
            </div>

            <span
              aria-hidden="true"
              className="grid size-8.5 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground group-focus-visible:bg-primary group-focus-visible:text-primary-foreground motion-reduce:transition-none">
              <ChevronRight className="size-5 rtl:rotate-180" />
            </span>
          </div>

          <div className="border-t pt-5">
            {inProgress && totalDays !== null ? (
              <TripProgress
                currentDay={differenceInCalendarDays(today, start) + 1}
                totalDays={totalDays}
                t={t}
              />
            ) : (
              <p className="text-2xl font-medium text-muted-foreground tabular-nums">
                {t.rich("tripCountdownValue", {
                  count: Math.max(0, differenceInCalendarDays(start, today)),
                  number: bigNumber,
                })}
              </p>
            )}
          </div>
        </div>
      </Link>
    </section>
  );
}

function bigNumber(chunks: ReactNode) {
  return <span className="text-5xl font-semibold tracking-tight text-foreground lg:text-6xl">{chunks}</span>;
}

interface TripProgressProps {
  currentDay: number;
  totalDays: number;
  t: Translator;
}

function TripProgress({ currentDay, totalDays, t }: TripProgressProps) {
  return (
    <div className="space-y-4">
      <p className="text-2xl font-medium text-muted-foreground tabular-nums">
        {t.rich("tripDayPosition", { day: currentDay, total: totalDays, number: bigNumber })}
      </p>

      {totalDays <= 12 ? (
        <div aria-hidden="true" className="flex gap-1">
          {Array.from({ length: totalDays }, (_, index) => {
            const day = index + 1;
            return (
              <div
                key={day}
                className={cn(
                  "h-2 min-w-0 flex-1 rounded-sm",
                  day < currentDay && "bg-primary/40",
                  day === currentDay && "bg-primary",
                  day > currentDay && "bg-muted-foreground/15"
                )}
              />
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
    </div>
  );
}
