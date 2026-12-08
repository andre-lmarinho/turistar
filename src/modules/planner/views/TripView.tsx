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

        <Tooltip content={t("addActivity")}>
          <ActivityDialogTrigger
            payload={{ dayId: day.id }}
            render={<Button icon="Plus" variant="ghost" />}
            aria-label={t("addActivity")}
            data-testid="add-activity"
            onClick={() => onCollapsedChange(false)}
            className="shrink-0 p-0 text-muted-foreground"
          />
        </Tooltip>

        <IconButton
          icon="ChevronDown"
          iconClassName={cn("motion-safe:transition-transform", collapsed && "-rotate-90 rtl:rotate-90")}
          label={t(collapsed ? "expandDay" : "collapseDay")}
          aria-expanded={!collapsed}
          onClick={() => onCollapsedChange(!collapsed)}
          className="text-muted-foreground"
        />
      </div>

      <ActivityList day={day} collapsed={collapsed} />
    </li>
  );
}

export function TripView({ selectedDayId, onSelectDay, days, onActivityMove }: TripViewProps) {
  const t = useTranslations();
  const format = useFormatter();

  const [itineraryOpen, setItineraryOpen] = useState(true);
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
    <>
      <div
        id="trip-itinerary-panel"
        className={cn(
          "flex min-h-0 min-w-0 w-full flex-col",
          "md:absolute md:inset-y-3 md:inset-s-3 md:z-10 md:w-(--itinerary-width) md:overflow-hidden md:rounded-xl md:border md:shadow-md",
          !itineraryOpen && "md:hidden"
        )}>
        <section
          aria-label={t("itinerary")}
          className="flex min-h-0 min-w-0 w-full flex-1 flex-col bg-muted md:bg-card">
          {days.length > 0 && (
            <div className="min-w-0 shrink-0 border-b md:hidden">
              <nav aria-label={t("daysLabel")} className={cn(styles.dayNavigationFrame, "min-w-0")}>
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
              </nav>
            </div>
          )}
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="hidden shrink-0 items-center justify-between gap-2 p-3 pb-1 md:flex">
              {currentDayId && (
                <ActivityDialogTrigger
                  payload={{ dayId: currentDayId }}
                  render={<Button icon="Plus" />}
                  onClick={() => setDayCollapsed(currentDayId, false)}>
                  {t("addActivity")}
                </ActivityDialogTrigger>
              )}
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
        </section>
      </div>

      <IconButton
        icon={itineraryOpen ? "ChevronLeft" : "ChevronRight"}
        iconClassName="rtl:rotate-180"
        label={t(itineraryOpen ? "hideItinerary" : "showItinerary")}
        aria-controls="trip-itinerary-panel"
        aria-expanded={itineraryOpen}
        onClick={() => setItineraryOpen((open) => !open)}
        className={cn(
          "hidden z-2 border-border bg-popover text-muted-foreground shadow-sm hover:text-primary md:absolute md:top-7 md:inline-flex",
          itineraryOpen
            ? "rounded-none rounded-e-md md:inset-s-[calc(var(--itinerary-width)+0.5rem)]"
            : "md:inset-s-3"
        )}
      />
    </>
  );
}
