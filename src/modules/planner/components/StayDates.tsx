"use client";

import { useFormatter, useTranslations } from "next-intl";

import { addNights, nightsBetween } from "@/features/activity/lib/stays";
import { formatTripDay } from "@/features/activity/lib/tripDay";
import type { DayPlan } from "@/features/activity/types";
import { Input, labelStyles, Select } from "@/ui/components/inputs";

type StayDatesProps = {
  days: DayPlan[];
  checkIn: string;
  nights: number;
  checkInTime: string;
  checkOutTime: string;
  onDatesChange: (checkIn: string, nights: number) => void;
  onTimesChange: (times: { startTime?: string; checkOutTime?: string }) => void;
  onBlur: () => void;
};

/** When a stay starts and ends. Changing one end keeps the other one where it is. */
export function StayDates({
  days,
  checkIn,
  nights,
  checkInTime,
  checkOutTime,
  onDatesChange,
  onTimesChange,
  onBlur,
}: StayDatesProps) {
  const t = useTranslations();
  const format = useFormatter();
  const checkOut = addNights(checkIn, nights);
  const toOption = (day: string) => ({ value: day, label: formatTripDay(format, day) });
  // People can leave on the morning after the last day of the trip.
  const longest = Math.max(nights, nightsBetween(checkIn, addNights(days[days.length - 1].id, 1)));
  const ends = [
    {
      name: "checkIn",
      day: checkIn,
      options: days.map(({ id }) => toOption(id)),
      onDayChange: (day: string) => onDatesChange(day, nightsBetween(day, checkOut)),
      time: checkInTime,
      onTimeChange: (startTime: string) => onTimesChange({ startTime }),
    },
    {
      name: "checkOut",
      day: checkOut,
      options: Array.from({ length: longest }, (_, index) => toOption(addNights(checkIn, index + 1))),
      onDayChange: (day: string) => onDatesChange(checkIn, nightsBetween(checkIn, day)),
      time: checkOutTime,
      onTimeChange: (time: string) => onTimesChange({ checkOutTime: time }),
    },
  ] as const;

  return (
    <div className="grid gap-5">
      {ends.map(({ name, day, options, onDayChange, time, onTimeChange }) => (
        <fieldset key={name} className="min-w-0">
          <legend className={labelStyles}>{t(name)}</legend>
          <div className="flex rounded-md border border-border bg-input-background">
            <Select
              options={options}
              value={day}
              onValueChange={(value) => value !== null && onDayChange(value)}
              aria-label={t(`${name}Day`)}
              className="flex-1 border-transparent bg-transparent"
              positionerProps={{ align: "start", sideOffset: 8 }}
            />
            <Input
              name={`${name}Time`}
              aria-label={t(`${name}Time`)}
              type="time"
              step={60}
              value={time}
              onChange={(event) => onTimeChange(event.target.value)}
              onBlur={onBlur}
              className="w-auto shrink-0 border-transparent bg-transparent tabular-nums"
            />
          </div>
        </fieldset>
      ))}
    </div>
  );
}
