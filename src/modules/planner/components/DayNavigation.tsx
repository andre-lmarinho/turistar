"use client";

import { useFormatter, useTranslations } from "next-intl";

import { type DayPlan, IDEAS_ID } from "@/features/activity/types";
import { Button, toggleStyles } from "@/ui/components/button";
import { cn } from "@/ui/utils/cn";

import { useToday } from "../hooks/useToday";
import { formatTripDay } from "../lib/tripDay";
import styles from "./DayNavigation.module.css";

type DayNavigationProps = {
  days: DayPlan[];
  /** How many activities wait for a day. */
  ideaCount: number;
  /** `IDEAS_ID` shows the ideas. Null shows every day. */
  selectedDayId: string | null;
  onSelectDay: (dayId: string | null) => void;
};

const scrollIntoCenter = (button: HTMLButtonElement | null) =>
  button?.scrollIntoView({ block: "nearest", inline: "center" });

export function DayNavigation({ days, ideaCount, selectedDayId, onSelectDay }: DayNavigationProps) {
  const t = useTranslations();
  const format = useFormatter();
  const today = useToday();

  if (days.length === 0) return null;
  // In a one-day trip, every day is that day.
  const selectedId = selectedDayId ?? (days.length === 1 ? days[0].id : null);

  const options = [
    { id: IDEAS_ID, label: ideaCount ? `${t("ideas")} (${ideaCount})` : t("ideas"), date: null },
    ...(days.length > 1 ? [{ id: null, label: t("allDays"), date: null }] : []),
    ...days.map((day, index) => ({
      id: day.id,
      label: day.id === today ? t("today") : `${t("day")} ${index + 1}`,
      date: formatTripDay(format, day.id, { day: "numeric", month: "short" }),
    })),
  ];

  return (
    <nav aria-label={t("daysLabel")} className={cn(styles.dayNavigationFrame, "min-w-0 shrink-0 border-b")}>
      <div className={cn(styles.dayNavigation, "flex gap-1 overflow-x-auto p-2")}>
        {options.map(({ id, label, date }) => {
          const selected = id === selectedId;
          return (
            <Button
              key={id}
              ref={selected ? scrollIntoCenter : undefined}
              variant="ghost"
              aria-pressed={selected}
              aria-label={date ? `${label}, ${date}` : undefined}
              onClick={() => onSelectDay(id)}
              className={cn(
                toggleStyles,
                "shrink-0 whitespace-nowrap px-3 py-1 text-muted-foreground focus-visible:-outline-offset-2"
              )}>
              {label}
            </Button>
          );
        })}
      </div>
    </nav>
  );
}
