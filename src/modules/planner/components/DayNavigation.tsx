"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import type { DayPlan } from "@/features/activity/types";
import { Button } from "@/ui/components/button";
import { cn } from "@/ui/utils/cn";

import { useToday } from "../hooks/useToday";
import styles from "./DayNavigation.module.css";

type DayNavigationProps = {
  days: DayPlan[];
  /** Null shows every day. */
  selectedDayId: string | null;
  onSelectDay: (dayId: string | null) => void;
};

/** Chooses the day that the itinerary and the map show. */
export function DayNavigation({ days, selectedDayId, onSelectDay }: DayNavigationProps) {
  const t = useTranslations();
  const format = useFormatter();
  const today = useToday();
  const selectedButton = useRef<HTMLButtonElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the selected button changes with the selected day.
  useEffect(() => {
    selectedButton.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [selectedDayId]);

  if (days.length < 2) return null;

  const options = [
    { id: null, label: t("allDays"), date: null },
    ...days.map((day, index) => ({
      id: day.id,
      label: day.id === today ? t("today") : `${t("day")} ${index + 1}`,
      date: format.dateTime(new Date(day.id), { day: "numeric", month: "short", timeZone: "UTC" }),
    })),
  ];

  return (
    <nav aria-label={t("daysLabel")} className={cn(styles.dayNavigationFrame, "min-w-0 shrink-0 border-b")}>
      <div className={cn(styles.dayNavigation, "flex gap-1 overflow-x-auto p-2")}>
        {options.map(({ id, label, date }) => {
          const selected = id === selectedDayId;
          return (
            <Button
              key={id}
              ref={selected ? selectedButton : undefined}
              variant="ghost"
              aria-pressed={selected}
              aria-label={date ? `${label}, ${date}` : undefined}
              onClick={() => onSelectDay(id)}
              className="shrink-0 whitespace-nowrap px-3 py-1 text-muted-foreground focus-visible:-outline-offset-2 aria-pressed:bg-selection aria-pressed:text-selection-foreground aria-pressed:hover:bg-selection-hover">
              {label}
            </Button>
          );
        })}
      </div>
    </nav>
  );
}
