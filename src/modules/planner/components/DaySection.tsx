"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { type Stay, staysOn } from "@/features/activity/lib/stays";
import type { DayPlan } from "@/features/activity/types";
import { Hotel, surfaceStyles } from "@/ui/components/display";

import { useToday } from "../hooks/useToday";
import { formatTripDay } from "../lib/tripDay";
import { ActivityDialogTrigger } from "./ActivityDialog";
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

/** The place where people sleep, on one of its days. */
function StayRow({ stay: { activity, checkIn, checkOut }, dayId }: { stay: Stay; dayId: string }) {
  const t = useTranslations();
  let moment = "";
  if (dayId === checkIn) moment = [t("checkIn"), activity.startTime].filter(Boolean).join(" ");
  if (dayId === checkOut) moment = [t("checkOut"), activity.checkOutTime].filter(Boolean).join(" ");

  return (
    <ActivityDialogTrigger
      payload={{ activityId: activity.id }}
      className="flex w-full min-w-0 cursor-pointer items-center gap-2 border-b px-3 py-2 text-start text-sm/5 hover:bg-interactive-hover focus-visible:outline-1 focus-visible:-outline-offset-2 focus-visible:outline-ring">
      <Hotel aria-hidden="true" className="mx-1.5 size-4 shrink-0 text-muted-foreground" />
      <span className="sr-only">{t("stay")}</span>{" "}
      <span className="min-w-0 flex-1 truncate" title={activity.title}>
        {activity.title}
      </span>{" "}
      {moment && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{moment}</span>}
    </ActivityDialogTrigger>
  );
}

type DaySectionProps = Omit<DayCardProps, "children"> & {
  stays: Stay[];
  /** The only day in view, so adding to it is the main action. */
  single?: boolean;
};

/** A trip day that can be edited. */
export function DaySection({ day, dayNumber, stays, single }: DaySectionProps) {
  return (
    <DayCard day={day} dayNumber={dayNumber}>
      {staysOn(stays, day.id).map((stay) => (
        <StayRow key={stay.activity.id} stay={stay} dayId={day.id} />
      ))}
      <ActivityList group={day} single={single} />
    </DayCard>
  );
}
