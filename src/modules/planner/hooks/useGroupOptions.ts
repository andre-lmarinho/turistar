"use client";

import { useFormatter, useTranslations } from "next-intl";
import { formatTripDay } from "@/features/activity/lib/tripDay";
import { type DayPlan, IDEAS_ID } from "@/features/activity/types";

/** Where an activity can go: the ideas, then each day. */
export function useGroupOptions(days: DayPlan[]) {
  const t = useTranslations();
  const format = useFormatter();
  return [
    { value: IDEAS_ID, label: t("ideas") },
    ...days.map(({ id }) => ({ value: id, label: formatTripDay(format, id) })),
  ];
}
