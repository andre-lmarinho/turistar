"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import type { DayPlan } from "@/features/activity/types";
import type { ActivityDestination } from "@/features/events/lib/planOperations";
import { Button, IconButton } from "@/ui/components/button";
import { List, surfaceStyles } from "@/ui/components/display";
import { Tooltip } from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";

import { ActivityDialogTrigger } from "../components/ActivityDialog";
import { ActivityDrag, ActivityList } from "../components/ActivityDrag";

import styles from "./TripView.module.css";

interface TripViewProps {
  selectedDayId?: string | null;
  onSelectDay?: (day: string) => void;
  days: DayPlan[];
  onActivityMove: (activityId: string, destination: ActivityDestination) => void;
}

type TripDayProps = {
  day: DayPlan;
  dayNumber: number;
  dateLabel: string;
  selected: boolean;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  t: ReturnType<typeof useTranslations>;
};

function TripDay({ day, dayNumber, dateLabel, selected, collapsed, onCollapsedChange, t }: TripDayProps) {
  return (
    <li
      data-selected={selected}
      className={cn(surfaceStyles(), "max-md:[&:not([data-selected=true])]:hidden")}>
      <div
        className={cn(
          "flex min-w-0 items-center gap-2 rounded-t-md px-3 py-2",
          "bg-secondary/50",
          collapsed && "rounded-b-md"
        )}>
        <span className="hidden size-7 shrink-0 place-items-center rounded-md bg-card text-xs font-semibold tabular-nums md:grid">
          {dayNumber}
        </span>

        <h3 className="min-w-0 flex-1 wrap-anywhere text-sm/5 font-semibold">
          <span className="md:hidden">{`${t("day")} ${dayNumber}`}</span>
          <span className="hidden md:inline">{dateLabel}</span>
        </h3>

        <Tooltip content={t("addActivity")} className="hidden md:block">
          <ActivityDialogTrigger
            payload={{ dayId: day.id }}
            render={<Button icon="Plus" variant="ghost" />}
            aria-label={t("addActivity")}
            data-testid="add-activity"
            onClick={() => onCollapsedChange(false)}
            className="shrink-0 text-muted-foreground md:size-9 md:p-0">
            <span className="md:hidden">{t("addActivity")}</span>
          </ActivityDialogTrigger>
        </Tooltip>

        <span className="hidden md:inline">
          <IconButton
            icon="ChevronDown"
            iconClassName={cn("motion-safe:transition-transform", collapsed && "-rotate-90 rtl:rotate-90")}
            label={t(collapsed ? "expandDay" : "collapseDay")}
            aria-expanded={!collapsed}
            onClick={() => onCollapsedChange(!collapsed)}
            className="text-muted-foreground"
          />
        </span>
      </div>

      <ActivityList day={day} collapsed={collapsed} />
    </li>
  );
}

export function TripView({ selectedDayId, onSelectDay, days, onActivityMove }: TripViewProps) {
  const t = useTranslations();
  const format = useFormatter();

  const [isItineraryOpen, setIsItineraryOpen] = useState(true);
  const [collapsedDayIds, setCollapsedDayIds] = useState<Set<string>>(() => new Set());

  const currentDayId = days.find((day) => day.id === selectedDayId)?.id ?? days[0]?.id;

  const selectedDayButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (currentDayId) {
      selectedDayButton.current?.scrollIntoView({
        block: "nearest",
        inline: "nearest",
      });
    }
  }, [currentDayId]);

  const allCollapsed = days.length > 0 && days.every((day) => collapsedDayIds.has(day.id));

  function setDayCollapsed(dayId: string, collapsed: boolean) {
    setCollapsedDayIds((previous) => {
      const next = new Set(previous);

      if (collapsed) next.add(dayId);
      else next.delete(dayId);

      return next;
    });
  }

  function toggleAllDays() {
    setCollapsedDayIds(allCollapsed ? new Set() : new Set(days.map((day) => day.id)));
  }

  return (
    <section
      className={cn(
        "relative flex min-h-0 min-w-0 flex-col bg-muted w-full md:w-[clamp(18rem,32%,30rem)] md:shrink-0 md:border-e",
        !isItineraryOpen && "md:w-14"
      )}>
      <div className="min-w-0 shrink-0 border-b md:hidden">
        <fieldset aria-label={t("daysLabel")} className={cn(styles.dayNavigationFrame, "min-w-0")}>
          <div className={cn(styles.dayNavigation, "flex gap-1 overflow-x-auto p-2")}>
            {days.map((day) => {
              const selected = day.id === currentDayId;

              return (
                <Button
                  key={day.id}
                  ref={selected ? selectedDayButton : undefined}
                  variant={selected ? "primary" : "ghost"}
                  aria-pressed={selected}
                  onClick={() => onSelectDay?.(day.id)}
                  className="shrink-0 whitespace-nowrap px-3 py-1 focus-visible:-outline-offset-2">
                  {format.dateTime(new Date(day.id), {
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  })}
                </Button>
              );
            })}
          </div>
        </fieldset>
      </div>
      <div className={cn("flex min-h-0 flex-1 flex-col", !isItineraryOpen && "md:hidden")}>
        <div className="flex shrink-0 items-center justify-between gap-2 md:px-3 md:py-2">
          <h2 className="max-md:sr-only wrap-anywhere text-base/6 font-semibold">{t("itinerary")}</h2>

          <div className="hidden shrink-0 items-center gap-1 md:flex">
            <IconButton
              icon="ChevronDown"
              iconClassName={cn(
                "motion-safe:transition-transform",
                allCollapsed && "-rotate-90 rtl:rotate-90"
              )}
              disabled={days.length === 0}
              label={t(allCollapsed ? "expandAllDays" : "collapseAllDays")}
              onClick={toggleAllDays}
              className="text-muted-foreground"
            />

            <IconButton
              icon="EyeOff"
              label={t("hideItinerary")}
              onClick={() => setIsItineraryOpen(false)}
              className="text-muted-foreground"
            />
          </div>
        </div>
        <ActivityDrag id="trip-itinerary" days={days} onActivityMove={onActivityMove}>
          {days.length > 0 ? (
            <ol
              aria-label={t("daysLabel")}
              className="min-h-0 flex-1 space-y-3 overflow-y-auto p-2 scrollbar-thin [scrollbar-color:var(--border)_transparent]">
              {days.map((day, index) => (
                <TripDay
                  key={day.id}
                  day={day}
                  dayNumber={index + 1}
                  dateLabel={format.dateTime(new Date(day.id), {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  })}
                  selected={day.id === currentDayId}
                  collapsed={collapsedDayIds.has(day.id)}
                  onCollapsedChange={(collapsed) => setDayCollapsed(day.id, collapsed)}
                  t={t}
                />
              ))}
            </ol>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-5 text-center">
              <List className="size-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-base/6 font-semibold">{t("itineraryStartsWithDates")}</p>
              <p className="text-pretty text-sm/5 text-muted-foreground">{t("chooseTripDatesHint")}</p>
            </div>
          )}
        </ActivityDrag>
      </div>
      {!isItineraryOpen && (
        <IconButton
          icon="List"
          label={t("showItinerary")}
          onClick={() => setIsItineraryOpen(true)}
          className="absolute inset-block-start-1 inset-inline-start-1 hidden text-muted-foreground md:inline-flex"
        />
      )}
    </section>
  );
}
