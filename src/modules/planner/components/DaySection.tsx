"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import type { DayPlan } from "@/features/activity/types";
import { surfaceStyles } from "@/ui/components/display";

import { useToday } from "../hooks/useToday";
import { formatTripDay } from "../lib/tripDay";
import { ActivityList } from "./ActivityDrag";

type PlanSectionProps = {
  /** A day number or an icon. */
  badge: ReactNode;
  title: string;
  /** Something to do with the whole list. */
  action?: ReactNode;
  children: ReactNode;
};

/** A titled list of the trip: a day, or the ideas. */
export function PlanSection({ badge, title, action, children }: PlanSectionProps) {
  return (
    <section className={surfaceStyles({ className: "overflow-hidden" })}>
      <div className="flex min-w-0 items-center gap-2 bg-secondary/50 px-3 py-2">
        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-card text-xs font-semibold tabular-nums">
          {badge}
        </span>
        <h2 className="min-w-0 wrap-anywhere text-sm/5 font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

type DayCardProps = {
  day: DayPlan;
  dayNumber: number;
  children: ReactNode;
};

/** One trip day, the same in the itinerary, on the board, and in an invite. */
export function DayCard({ day, dayNumber, children }: DayCardProps) {
  const t = useTranslations();
  const format = useFormatter();
  const today = useToday();
  const date = formatTripDay(format, day.id, { weekday: "short", day: "numeric", month: "short" });

  return (
    <PlanSection badge={dayNumber} title={day.id === today ? `${t("today")}, ${date}` : date}>
      {children}
    </PlanSection>
  );
}

type DaySectionProps = Omit<DayCardProps, "children"> & {
  /** The only day in view, so adding to it is the main action. */
  single?: boolean;
};

/** A trip day that can be edited. */
export function DaySection({ day, dayNumber, single }: DaySectionProps) {
  return (
    <DayCard day={day} dayNumber={dayNumber}>
      <ActivityList group={day} single={single} />
    </DayCard>
  );
}
