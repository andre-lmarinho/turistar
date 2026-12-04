"use client";

import { DndContext, DragOverlay, useDroppable } from "@dnd-kit/core";
import { restrictToVerticalAxis, restrictToWindowEdges } from "@dnd-kit/modifiers";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import type { Activity, DayPlan } from "@/features/activity/types";
import type { ActivityDestination } from "@/features/events/lib/planOperations";
import { useDragHandlers } from "@/modules/planner/hooks/useDragHandlers";
import { containerCollisionDetection } from "@/modules/planner/lib/dragUtils";
import { Button } from "@/ui/components/button";
import { ChevronDown, EyeOff, GripVertical, List, MapPin, Plus } from "@/ui/components/icon";
import { Tooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/utils/cn";

import styles from "./TripView.module.css";

interface TripViewProps {
  selectedDayId?: string | null;
  onSelectDay?: (day: string) => void;
  days: DayPlan[];
  onActivitySelect: (activity: Activity, dayId: string) => void;
  onActivityMove: (activityId: string, destination: ActivityDestination) => void;
  onFallbackAdd: (dayId: string, index: number) => void;
}

const iconButtonClass = "size-8 shrink-0 p-0 text-muted-foreground focus-visible:-outline-offset-2";

function ActivityContent({ activity, title }: { activity: Activity; title: string }) {
  const { imageUrl, startTime, address } = activity;

  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-muted">
        <MapPin className="col-start-1 row-start-1 size-4 text-muted-foreground" />

        {imageUrl ? <ActivityImage key={imageUrl} src={imageUrl} /> : null}
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-sm font-medium" title={title}>
          {title}
        </span>

        {(startTime || address) && (
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            {startTime && <span className="shrink-0 tabular-nums">{startTime}</span>}

            {startTime && address && <span aria-hidden="true">·</span>}

            {address && (
              <span className="min-w-0 truncate" title={address}>
                {address}
              </span>
            )}
          </span>
        )}
      </span>
    </span>
  );
}

function ActivityImage({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <Image
      src={src}
      alt=""
      width={80}
      height={80}
      className="col-start-1 row-start-1 size-full object-cover"
      onError={() => setFailed(true)}
    />
  );
}

type SortableActivityProps = {
  activity: Activity;
  title: string;
  onSelect: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  labels: {
    reorder: string;
    moveUp: string;
    moveDown: string;
  };
};

function SortableActivity({
  activity,
  title,
  onSelect,
  onMoveUp,
  onMoveDown,
  labels,
}: SortableActivityProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({
      id: activity.id,
      animateLayoutChanges: () => false,
    });

  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "group flex min-w-0 items-center gap-1 rounded-lg transition-colors",
        "hover:bg-interactive-hover focus-within:bg-interactive-hover",
        isDragging && "opacity-0"
      )}>
      <button
        type="button"
        data-no-drag-scroll
        onClick={onSelect}
        className="flex min-w-0 flex-1 cursor-pointer rounded-lg px-3 py-3 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
        <ActivityContent activity={activity} title={title} />
      </button>

      <div className="flex shrink-0 items-center pe-2 text-muted-foreground opacity-50 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        <div className="flex flex-col">
          <Tooltip content={labels.moveUp}>
            <Button
              variant="ghost"
              aria-label={`${labels.moveUp}: ${title}`}
              aria-disabled={!onMoveUp || isDragging}
              onClick={() => {
                if (!isDragging) onMoveUp?.();
              }}
              className="size-6 rounded-sm p-0 focus-visible:-outline-offset-2">
              <ChevronDown className="size-3.5 rotate-180" aria-hidden="true" />
            </Button>
          </Tooltip>

          <Tooltip content={labels.moveDown}>
            <Button
              variant="ghost"
              aria-label={`${labels.moveDown}: ${title}`}
              aria-disabled={!onMoveDown || isDragging}
              onClick={() => {
                if (!isDragging) onMoveDown?.();
              }}
              className="size-6 rounded-sm p-0 focus-visible:-outline-offset-2">
              <ChevronDown className="size-3.5" aria-hidden="true" />
            </Button>
          </Tooltip>
        </div>

        <Tooltip content={labels.reorder}>
          <Button
            ref={setActivatorNodeRef}
            variant="ghost"
            {...attributes}
            {...listeners}
            aria-label={`${labels.reorder}: ${title}`}
            data-testid="activity-drag-handle"
            className="h-10 w-6 cursor-grab touch-none p-0 active:cursor-grabbing focus-visible:-outline-offset-2">
            <GripVertical className="size-4" aria-hidden="true" />
          </Button>
        </Tooltip>
      </div>
    </article>
  );
}

type TripDayProps = Pick<TripViewProps, "onActivitySelect" | "onActivityMove" | "onFallbackAdd"> & {
  day: DayPlan;
  dayNumber: number;
  dateLabel: string;
  selected: boolean;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  t: ReturnType<typeof useTranslations>;
};

function TripDay({
  day,
  dayNumber,
  dateLabel,
  selected,
  collapsed,
  onCollapsedChange,
  onActivitySelect,
  onActivityMove,
  onFallbackAdd,
  t,
}: TripDayProps) {
  const { setNodeRef, isOver } = useDroppable({ id: day.id });
  const { activities } = day;

  const labels = {
    reorder: t("reorderActivity"),
    moveUp: t("moveActivityUp"),
    moveDown: t("moveActivityDown"),
  };

  function moveActivity(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;

    if (targetIndex < 0 || targetIndex >= activities.length) return;

    onActivityMove(activities[index].id, {
      toDayId: day.id,
      beforeActivityId: activities[direction === -1 ? index - 1 : index + 2]?.id,
    });
  }

  return (
    <li
      ref={setNodeRef}
      data-selected={selected}
      className={cn(
        "rounded-lg bg-card max-md:[&:not([data-selected=true])]:hidden",
        isOver && "ring-2 ring-primary/40"
      )}>
      <div
        className={cn(
          "flex min-w-0 items-center gap-2 rounded-t-lg px-3 py-2",
          "bg-secondary/50",
          collapsed && "rounded-b-lg"
        )}>
        <span className="hidden size-7 shrink-0 place-items-center rounded-md bg-card text-xs font-semibold tabular-nums md:grid">
          {dayNumber}
        </span>

        <h2 className="flex-1 truncate text-sm font-semibold">
          <span className="md:hidden">{`${t("day")} ${dayNumber}`}</span>
          <span className="hidden md:inline">{dateLabel}</span>
        </h2>

        <Tooltip content={t("addActivity")}>
          <Button
            variant="ghost"
            aria-label={t("addActivity")}
            data-testid="add-activity"
            onClick={() => {
              onCollapsedChange(false);
              onFallbackAdd(day.id, activities.length);
            }}
            className={cn(iconButtonClass, "w-auto gap-1.5 px-2 text-xs md:size-8 md:w-8 md:gap-0 md:p-0")}>
            <Plus className="size-4" aria-hidden="true" />
            <span className="md:hidden">{t("addActivity")}</span>
          </Button>
        </Tooltip>

        <span className="hidden md:inline">
          <Tooltip content={t(collapsed ? "expandDay" : "collapseDay")}>
            <Button
              variant="ghost"
              aria-label={t(collapsed ? "expandDay" : "collapseDay")}
              aria-expanded={!collapsed}
              onClick={() => onCollapsedChange(!collapsed)}
              className={iconButtonClass}>
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  "size-4 motion-safe:transition-transform",
                  collapsed && "-rotate-90 rtl:rotate-90"
                )}
              />
            </Button>
          </Tooltip>
        </span>
      </div>

      {!collapsed && (
        <div className="space-y-1 p-2">
          <SortableContext
            id={day.id}
            items={activities.map((activity) => activity.id)}
            strategy={verticalListSortingStrategy}>
            {activities.map((activity, index) => (
              <SortableActivity
                key={activity.id}
                activity={activity}
                title={activity.title.trim() || t("untitledActivity")}
                labels={labels}
                onSelect={() => onActivitySelect(activity, day.id)}
                onMoveUp={index > 0 ? () => moveActivity(index, -1) : undefined}
                onMoveDown={index < activities.length - 1 ? () => moveActivity(index, 1) : undefined}
              />
            ))}
          </SortableContext>

          {activities.length === 0 && (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">{t("nothingPlannedYet")}</p>
          )}
        </div>
      )}
    </li>
  );
}

export function TripView({
  selectedDayId,
  onSelectDay,
  days,
  onActivitySelect,
  onActivityMove,
  onFallbackAdd,
}: TripViewProps) {
  const t = useTranslations();
  const format = useFormatter();

  const [isItineraryOpen, setIsItineraryOpen] = useState(true);
  const [collapsedDayIds, setCollapsedDayIds] = useState<Set<string>>(() => new Set());

  const {
    previewDays: draftDays,
    activeId,
    sensors,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
    handleDragCancel,
  } = useDragHandlers(days, { onActivityMove });

  const activeActivity = activeId
    ? draftDays.flatMap((day) => day.activities).find((activity) => activity.id === String(activeId))
    : undefined;

  const currentDayId = draftDays.find((day) => day.id === selectedDayId)?.id ?? draftDays[0]?.id;

  const selectedDayButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (currentDayId) {
      selectedDayButton.current?.scrollIntoView({
        block: "nearest",
        inline: "nearest",
      });
    }
  }, [currentDayId]);

  const allCollapsed = draftDays.length > 0 && draftDays.every((day) => collapsedDayIds.has(day.id));

  function setDayCollapsed(dayId: string, collapsed: boolean) {
    setCollapsedDayIds((previous) => {
      const next = new Set(previous);

      if (collapsed) next.add(dayId);
      else next.delete(dayId);

      return next;
    });
  }

  function toggleAllDays() {
    setCollapsedDayIds(allCollapsed ? new Set() : new Set(draftDays.map((day) => day.id)));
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
            {draftDays.map((day) => {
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
        <div className="hidden shrink-0 items-center justify-between px-3 py-2 md:flex">
          <p className="text-sm font-semibold">{t("itinerary")}</p>

          <div className="flex items-center gap-1">
            <Tooltip content={t(allCollapsed ? "expandAllDays" : "collapseAllDays")}>
              <Button
                variant="ghost"
                disabled={draftDays.length === 0}
                aria-label={t(allCollapsed ? "expandAllDays" : "collapseAllDays")}
                onClick={toggleAllDays}
                className={iconButtonClass}>
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    "size-4 motion-safe:transition-transform",
                    allCollapsed && "-rotate-90 rtl:rotate-90"
                  )}
                />
              </Button>
            </Tooltip>

            <Tooltip content={t("hideItinerary")}>
              <Button
                variant="ghost"
                aria-label={t("hideItinerary")}
                onClick={() => setIsItineraryOpen(false)}
                className={iconButtonClass}>
                <EyeOff className="size-4" aria-hidden="true" />
              </Button>
            </Tooltip>
          </div>
        </div>
        <DndContext
          id="trip-itinerary"
          sensors={sensors}
          collisionDetection={containerCollisionDetection}
          modifiers={[restrictToVerticalAxis, restrictToWindowEdges]}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}>
          {draftDays.length > 0 ? (
            <ol
              aria-label={t("daysLabel")}
              className="min-h-0 flex-1 space-y-3 overflow-y-auto p-2 scrollbar-thin [scrollbar-color:var(--border)_transparent]">
              {draftDays.map((day, index) => (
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
                  onActivitySelect={onActivitySelect}
                  onActivityMove={onActivityMove}
                  onFallbackAdd={onFallbackAdd}
                  t={t}
                />
              ))}
            </ol>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-5 text-center">
              <List className="size-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-semibold">{t("itineraryStartsWithDates")}</p>
              <p className="text-xs text-muted-foreground">{t("chooseTripDatesHint")}</p>
            </div>
          )}

          <DragOverlay>
            {activeActivity && (
              <div inert aria-hidden="true" className="rounded-lg border bg-card px-3 py-3 shadow-lg">
                <ActivityContent
                  activity={activeActivity}
                  title={activeActivity.title.trim() || t("untitledActivity")}
                />
              </div>
            )}
          </DragOverlay>
        </DndContext>
      </div>
      {!isItineraryOpen && (
        <Tooltip content={t("showItinerary")}>
          <Button
            variant="ghost"
            aria-label={t("showItinerary")}
            onClick={() => setIsItineraryOpen(true)}
            className={cn(
              iconButtonClass,
              "absolute inset-block-start-1 inset-inline-start-1 hidden size-8 md:inline-flex"
            )}>
            <List className="size-4" aria-hidden="true" />
          </Button>
        </Tooltip>
      )}
    </section>
  );
}
