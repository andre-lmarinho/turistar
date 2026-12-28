"use client";

import { useFormatter, useTranslations } from "next-intl";

import { getActivityDuration, getActivityEndTime } from "@/features/activity/lib/schedule";
import { formatTripDay } from "@/features/activity/lib/tripDay";
import { type DayPlan, IDEAS_ID } from "@/features/activity/types";
import { ArrowRight } from "@/ui/components/display";
import { Input, labelStyles, Select } from "@/ui/components/inputs";
import { useGroupOptions } from "../hooks/useGroupOptions";

type ActivityWhenProps = {
  days: DayPlan[];
  /** The day of the activity, or `IDEAS_ID`. */
  dayId: string;
  startTime: string;
  startLabel: string;
  endLabel: string;
  duration: string;
  onDayChange: (dayId: string) => void;
  onTimesChange: (times: { startTime?: string; duration?: string }) => void;
  onBlur: () => void;
};

/** The day of an activity, when it starts and when it ends. */
export function ActivityWhen({
  days,
  dayId,
  startTime,
  startLabel,
  endLabel,
  duration,
  onDayChange,
  onTimesChange,
  onBlur,
}: ActivityWhenProps) {
  const t = useTranslations();
  const format = useFormatter();
  const groupOptions = useGroupOptions(days);
  const dayLabel =
    dayId === IDEAS_ID
      ? t("ideas")
      : formatTripDay(format, dayId, { weekday: "long", day: "numeric", month: "long" });

  return (
    <fieldset className="min-w-0">
      <legend className={labelStyles}>{t("activityWhen")}</legend>
      <div className="rounded-md border border-border bg-input-background @md:flex">
        <Select
          options={groupOptions}
          value={dayId}
          onValueChange={(next) => next !== null && onDayChange(next)}
          aria-label={`${t("changeDay")}: ${dayLabel}`}
          className="border-transparent bg-transparent @md:w-auto @md:flex-1"
          positionerProps={{ align: "start", sideOffset: 8 }}
        />
        <div className="flex items-center border-t border-border @md:border-t-0 @md:border-s">
          <Input
            id="start-time"
            name="startTime"
            aria-label={startLabel}
            type="time"
            step={60}
            value={startTime}
            onChange={({ target: { value } }) =>
              onTimesChange(value ? { startTime: value } : { startTime: "", duration: "" })
            }
            onBlur={onBlur}
            className="w-auto border-transparent bg-transparent tabular-nums"
          />
          {startTime ? (
            <>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <Input
                id="end-time"
                name="endTime"
                aria-label={endLabel}
                type="time"
                step={60}
                value={getActivityEndTime(startTime, duration)}
                onChange={(event) =>
                  onTimesChange({ duration: getActivityDuration(startTime, event.target.value) })
                }
                onBlur={onBlur}
                className="w-auto border-transparent bg-transparent tabular-nums"
              />
            </>
          ) : null}
        </div>
      </div>
    </fieldset>
  );
}
