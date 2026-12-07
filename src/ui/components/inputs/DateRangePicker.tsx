"use client";

import { format } from "date-fns";
import { enUS, ptBR } from "date-fns/locale";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";
import type { DateRange } from "react-day-picker";

import { IconButton } from "@/ui/components/button";
import { Calendar as CalendarIcon } from "@/ui/components/display";
import { Popover, PopoverContent, PopoverTriggerButton } from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";
import { Calendar } from "./Calendar";
import { inputStyles } from "./inputStyles";

interface Props extends Omit<React.ComponentPropsWithoutRef<"button">, "value" | "onChange" | "children"> {
  className?: string;
  value: DateRange | undefined;
  onChange: (range: DateRange | undefined) => void;
  disabled?: boolean;
  iconOnly?: boolean;
  resetOnSelect?: boolean;
}

export const DateRangePicker = React.forwardRef<HTMLButtonElement, Props>(function DateRangePicker(
  { className, value, onChange, disabled = false, iconOnly = false, resetOnSelect = false, ...props },
  ref
) {
  const [open, setOpen] = React.useState(false);
  const t = useTranslations();
  const locale = useLocale() === "pt-BR" ? ptBR : enUS;
  const datePattern = locale === ptBR ? "dd LLL" : "LLL dd";
  const dateWithYearPattern = locale === ptBR ? "dd LLL y" : "LLL dd, y";

  const label = value?.from
    ? value.to
      ? `${format(value.from, datePattern, { locale })} - ${format(value.to, dateWithYearPattern, { locale })}`
      : format(value.from, dateWithYearPattern, { locale })
    : t("pickDateRange");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {iconOnly ? (
        <IconButton
          icon="Calendar"
          {...props}
          ref={ref}
          render={<PopoverTriggerButton />}
          label={props["aria-label"] ?? label}
          tooltip={label}
          data-testid="date-picker"
          className={className}
          disabled={disabled}
        />
      ) : (
        <PopoverTriggerButton
          {...props}
          ref={ref}
          aria-label={props["aria-label"] ?? label}
          className={cn(
            inputStyles(),
            "inline-flex cursor-pointer items-center justify-between gap-4 text-sm font-normal focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            !value?.from && "text-muted-foreground",
            className
          )}
          disabled={disabled}>
          <span className={cn("flex-1 truncate text-left", !value?.from && "text-muted-foreground italic")}>
            {label}
          </span>
          <CalendarIcon className="text-muted-foreground size-4" aria-hidden="true" />
        </PopoverTriggerButton>
      )}
      <PopoverContent className="p-0 shadow-lg" align="start" side="bottom" sideOffset={8}>
        <Calendar
          locale={locale}
          mode="range"
          resetOnSelect={resetOnSelect}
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
