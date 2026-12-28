"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { formatTripDay } from "@/features/activity/lib/tripDay";
import type { DayPlan } from "@/features/activity/types";
import { useToday } from "@/modules/planner/hooks/useToday";
import { PlanSection } from "./PlanSection";

type DayCardProps = {
  day: DayPlan;
  dayNumber: number;
  children: ReactNode;
};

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
