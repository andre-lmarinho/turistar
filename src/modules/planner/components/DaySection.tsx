"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";

import { type Stay, staysOn } from "@/features/activity/lib/stays";
import { Hotel } from "@/ui/components/display";

import { ActivityDialogTrigger } from "./ActivityDialog/ActivityDialog";
import { ActivityList } from "./ActivityDrag/ActivityDrag";
import { DayCard } from "./DayCard";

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

type DaySectionProps = Omit<ComponentProps<typeof DayCard>, "children"> & {
  stays: Stay[];
  /** The only day in view, so adding to it is the main action. */
  single?: boolean;
  showExplore?: boolean;
};

/** A trip day that can be edited. */
export function DaySection({ day, dayNumber, stays, single, showExplore }: DaySectionProps) {
  return (
    <DayCard day={day} dayNumber={dayNumber}>
      {staysOn(stays, day.id).map((stay) => (
        <StayRow key={stay.activity.id} stay={stay} dayId={day.id} />
      ))}
      <ActivityList group={day} single={single} showExplore={showExplore} />
    </DayCard>
  );
}
