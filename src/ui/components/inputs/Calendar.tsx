"use client";

import type * as React from "react";
import type { ChevronProps } from "react-day-picker";
import { type DayButton, DayPicker } from "react-day-picker";
import { ChevronLeft, ChevronRight } from "@/ui/components/display";
import { cn } from "@/ui/utils/cn";
import { focusElement } from "@/ui/utils/focusElement";
import { Tooltip } from "../overlays/Tooltip";

export function Calendar(props: React.ComponentProps<typeof DayPicker>) {
  const navButtonClasses =
    "inline-flex items-center justify-center rounded-full border border-border bg-popover text-foreground motion-safe:transition-colors enabled:hover:bg-interactive-hover focus-visible:outline-1 focus-visible:outline-offset-0 size-(--cell-size) p-0 select-none disabled:opacity-50 aria-disabled:opacity-50";

  return (
    <DayPicker
      showOutsideDays
      className="bg-popover p-3 [--cell-size:--spacing(8)]"
      classNames={{
        root: "w-fit",
        months: "flex gap-4 flex-col md:flex-row relative",
        month: "flex flex-col w-full gap-4",
        nav: "flex items-center gap-1 w-full absolute top-0 inset-x-0 justify-between",
        button_previous: navButtonClasses,
        button_next: navButtonClasses,
        month_caption: "flex items-center justify-center h-(--cell-size) w-full px-(--cell-size)",
        caption_label: "select-none text-sm font-medium",
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday: "text-muted-foreground rounded-md flex-1 font-normal text-xs/4 select-none",
        week: "flex w-full mt-2",
        day: "relative w-full h-full p-0 text-center [&:first-child[data-selected=true]_button]:rounded-l-md [&:last-child[data-selected=true]_button]:rounded-r-md group/day aspect-square select-none",
        range_start: "rounded-l-md bg-selection",
        range_middle: "rounded-none",
        range_end: "rounded-r-md bg-selection",
        today: "bg-muted text-foreground rounded-md data-[selected=true]:rounded-none",
        outside: "text-muted-foreground aria-selected:text-muted-foreground",
        disabled: "text-muted-foreground opacity-50",
        hidden: "invisible",
      }}
      components={{
        Chevron: CalendarChevron,
        DayButton: CalendarDayButton,
        NextMonthButton: CalendarNavButton,
        PreviousMonthButton: CalendarNavButton,
      }}
      {...props}
    />
  );
}

function CalendarNavButton(props: React.ComponentProps<"button">) {
  return (
    <Tooltip content={props["aria-label"]}>
      <button {...props} />
    </Tooltip>
  );
}

function CalendarChevron({ className, orientation, ...props }: ChevronProps) {
  const Icon = orientation === "left" ? ChevronLeft : ChevronRight;
  return <Icon aria-hidden="true" className={cn("size-4", className)} {...props} />;
}

function CalendarDayButton({ className, day, modifiers, ...props }: React.ComponentProps<typeof DayButton>) {
  return (
    <button
      type="button"
      ref={modifiers.focused ? focusElement : undefined}
      data-day={day.date.toLocaleDateString()}
      data-selected-single={
        modifiers.selected && !modifiers.range_start && !modifiers.range_end && !modifiers.range_middle
      }
      data-range-start={modifiers.range_start}
      data-range-end={modifiers.range_end}
      data-range-middle={modifiers.range_middle}
      className={cn(
        "data-[selected-single=true]:bg-primary data-[selected-single=true]:text-primary-foreground data-[selected-single=true]:hover:bg-primary-hover data-[range-middle=true]:bg-selection data-[range-middle=true]:text-selection-foreground data-[range-middle=true]:hover:bg-selection-hover data-[range-start=true]:bg-primary data-[range-start=true]:text-primary-foreground data-[range-start=true]:hover:bg-primary-hover data-[range-end=true]:bg-primary data-[range-end=true]:text-primary-foreground data-[range-end=true]:hover:bg-primary-hover group-data-[focused=true]/day:border-ring group-data-[focused=true]/day:ring-ring enabled:hover:bg-interactive-hover flex aspect-square size-auto w-full min-w-(--cell-size) flex-col items-center justify-center gap-1 leading-none font-normal motion-safe:transition-colors group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:ring-[3px] data-[range-end=true]:rounded-md data-[range-end=true]:rounded-r-md data-[range-middle=true]:rounded-none data-[range-start=true]:rounded-md data-[range-start=true]:rounded-l-md",
        className
      )}
      {...props}
    />
  );
}
