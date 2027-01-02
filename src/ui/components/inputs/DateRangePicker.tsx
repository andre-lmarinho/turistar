"use client";

import { format } from "date-fns";
import { enUS, ptBR } from "date-fns/locale";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";
import type { DateRange } from "react-day-picker";

import { Calendar as CalendarIcon } from "@/ui/components/display";
import { cn } from "@/ui/utils/cn";
import { Popover, PopoverContent, PopoverTriggerButton } from "../overlays/Popover";
import { Calendar } from "./Calendar";
import { inputStyles } from "./inputStyles";

const DATE_FORMATS = {
  en: { locale: enUS, datePattern: "LLL dd", dateWithYearPattern: "LLL dd, y" },
  "pt-BR": { locale: ptBR, datePattern: "dd LLL", dateWithYearPattern: "dd LLL y" },
};

interface Props extends Omit<React.ComponentPropsWithoutRef<"button">, "value" | "onChange" | "children"> {
  className?: string;
  value: DateRange | undefined;
  onChange: (range: DateRange | undefined) => void;
  disabled?: boolean;
  /** Shows the first and the last day side by side, each with its weekday. */
  split?: boolean;
}

export const DateRangePicker = React.forwardRef<HTMLButtonElement, Props>(function DateRangePicker(
  { className, value, onChange, disabled = false, split = false, ...props },
  ref
) {
  const [open, setOpen] = React.useState(false);
  const t = useTranslations();
  const { locale, datePattern, dateWithYearPattern } = DATE_FORMATS[useLocale()];

  const label = value?.from
    ? value.to
      ? `${format(value.from, datePattern, { locale })} - ${format(value.to, dateWithYearPattern, { locale })}`
      : format(value.from, dateWithYearPattern, { locale })
    : t("pickDateRange");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTriggerButton
        {...props}
        ref={ref}
        aria-label={props["aria-label"] ?? label}
        className={cn(
          inputStyles,
          "inline-flex cursor-pointer items-center justify-between gap-4 text-sm font-normal",
          split && "h-auto min-h-16 px-3 py-2",
          !value?.from && "text-muted-foreground",
          className
        )}
        disabled={disabled}>
        {split && value?.from ? (
          <span className="grid min-w-0 flex-1 grid-cols-2 divide-x text-start">
            {[
              { title: t("travelStartLabel"), day: value.from },
              { title: t("travelEndLabel"), day: value.to },
            ].map(({ title, day }) => (
              <span key={title} className="min-w-0 not-first:ps-3">
                <span className="block text-xs text-muted-foreground">
                  {day ? `${title} · ${format(day, "EEE", { locale })}` : title}
                </span>
                <span className="block text-base font-semibold tracking-tight tabular-nums max-[22rem]:text-sm sm:text-lg">
                  {day ? format(day, dateWithYearPattern, { locale }) : "–"}
                </span>
              </span>
            ))}
          </span>
        ) : (
          <span className="min-w-0 flex-1 truncate text-start">{label}</span>
        )}
        <CalendarIcon className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
      </PopoverTriggerButton>
      <PopoverContent aria-label={t("pickDateRange")} align="start">
        <Calendar
          locale={locale}
          mode="range"
          resetOnSelect
          selected={value}
          onSelect={onChange}
          defaultMonth={value?.from}
          numberOfMonths={2}
          disabled={disabled ? () => true : undefined}
        />
      </PopoverContent>
    </Popover>
  );
});
