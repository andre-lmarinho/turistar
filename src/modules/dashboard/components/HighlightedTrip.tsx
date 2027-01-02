import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { formatTripDay } from "@/features/activity/lib/tripDay";
import { planPath } from "@/lib/urls/paths";
import type { DashboardTrip } from "@/modules/dashboard/lib/dashboardModel";
import { Button, buttonStyles } from "@/ui/components/button";
import { Calendar, ChevronRight, surfaceStyles } from "@/ui/components/display";
import { cn } from "@/ui/utils/cn";

import { CreateTripDialogTrigger } from "./CreateTripDialog";
import { TripCover } from "./TripCover";
import { TripSettingsButton } from "./TripSettingsButton";

export function HighlightedTrip({ trip }: { trip: DashboardTrip | null }) {
  const t = useTranslations();
  const format = useFormatter();

  if (!trip) {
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

  const { plan, dayCount, currentDay, inProgress } = trip;
  const dateLabel = (day: string) => formatTripDay(format, day, { month: "short", day: "numeric" });

  return (
    <section aria-labelledby="highlighted-trip-heading" className="relative grid min-w-0">
      <Link
        href={planPath(plan.id)}
        className={surfaceStyles({
          interactive: true,
          className: "group grid overflow-hidden md:grid-cols-2",
        })}>
        <div className="relative aspect-16/10 md:-me-6 md:aspect-auto md:min-h-80">
          <div className="absolute inset-0 overflow-hidden max-md:mask-b-from-65% md:mask-r-from-72%">
            <TripCover image={plan.coverImage} />
          </div>

          <p className="absolute inset-s-4 top-4 flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-full bg-backdrop px-3 py-1.5 text-sm font-medium text-white">
            {inProgress ? (
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-emerald-500" />
            ) : (
              <Calendar aria-hidden="true" className="size-4 shrink-0" />
            )}

            {t(inProgress ? "currentTrip" : "nextTrip")}
          </p>
        </div>

        <div className="relative flex min-w-0 flex-col justify-between gap-6 p-5 sm:p-6 lg:p-8">
          <div className="min-w-0 space-y-1">
            <h2
              id="highlighted-trip-heading"
              className="font-heading wrap-anywhere text-balance text-3xl/tight font-semibold tracking-tight md:pe-10 lg:text-4xl/tight">
              {plan.destination}
            </h2>

            <p className="text-sm text-muted-foreground">
              {dateLabel(plan.startDate)} – {dateLabel(plan.endDate)} · {t("dayCount", { count: dayCount })}
            </p>
          </div>

          {inProgress ? (
            <TripProgress currentDay={currentDay} totalDays={dayCount} />
          ) : (
            <p className="text-2xl font-medium text-muted-foreground tabular-nums">
              {t.rich("tripCountdownValue", {
                count: 1 - currentDay,
                number: bigNumber,
              })}
            </p>
          )}

          <span className={cn(buttonStyles(), "min-h-11 px-4 group-hover:bg-primary-hover md:self-start")}>
            {t("openItinerary")}
            <ChevronRight aria-hidden="true" className="size-4" />
          </span>
        </div>
      </Link>

      <TripSettingsButton
        plan={plan}
        className="absolute inset-e-3 top-3 size-11 rounded-full max-md:bg-backdrop max-md:text-white max-md:hover:bg-backdrop md:text-muted-foreground lg:inset-e-5 lg:top-6"
      />
    </section>
  );
}

function bigNumber(chunks: ReactNode) {
  return (
    <span className="text-7xl/none font-semibold tracking-tight text-foreground lg:text-8xl/none">
      {chunks}
    </span>
  );
}

interface TripProgressProps {
  currentDay: number;
  totalDays: number;
}

function TripProgress({ currentDay, totalDays }: TripProgressProps) {
  const t = useTranslations();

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
