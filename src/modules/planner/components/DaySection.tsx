"use client";

import { useFormatter, useTranslations } from "next-intl";

import type { DayPlan } from "@/features/activity/types";
import { surfaceStyles } from "@/ui/components/display";

import { useToday } from "../hooks/useToday";
import { formatTripDay } from "../lib/tripDay";
import { ActivityList } from "./ActivityDrag";

type DaySectionProps = {
  day: DayPlan;
  dayNumber: number;
  /** The only day in view, so adding to it is the main action. */
  single?: boolean;
};

/** One trip day, the same in the itinerary and on the board. */
export function DaySection({ day, dayNumber, single = false }: DaySectionProps) {
  const t = useTranslations();
  const format = useFormatter();
  const today = useToday();
  const date = formatTripDay(format, day.id, { weekday: "short", day: "numeric", month: "short" });

  return (
    <section className={surfaceStyles({ className: "overflow-hidden" })}>
      <div className="flex min-w-0 items-center gap-2 bg-secondary/50 px-3 py-2">
        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-card text-xs font-semibold tabular-nums">
          {dayNumber}
        </span>
        <h2 className="min-w-0 wrap-anywhere text-sm/5 font-semibold">
          {day.id === today ? `${t("today")}, ${date}` : date}
        </h2>
      </div>
      <ActivityList day={day} single={single} />
    </section>
  );
}
