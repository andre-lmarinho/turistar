"use client";

import { DndContext, DragOverlay, useDroppable } from "@dnd-kit/core";
import { restrictToVerticalAxis, restrictToWindowEdges } from "@dnd-kit/modifiers";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useActivityColors } from "@/features/activity/hooks/useActivityColors";
import type { Activity, DayPlan } from "@/features/activity/types";
import type { ActivityDestination } from "@/features/events/lib/planOperations";
import { useDragHandlers } from "@/modules/planner/hooks/useDragHandlers";
import { containerCollisionDetection } from "@/modules/planner/lib/dragUtils";
import { ChevronDown, EyeOff, GripVertical, List, Plus } from "@/ui/components/icon";
import { Tooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/utils/cn";

interface TripViewProps {
  mobile?: boolean;
  selectedDayId?: string | null;
  highlightedDayId?: string | null;
  onSelectDay?: (day: string) => void;
  days: DayPlan[];
  onActivitySelect: (activity: Activity, dayId: string) => void;
  onActivityMove: (activityId: string, destination: ActivityDestination) => void;
  onFallbackAdd: (dayId: string, index: number) => void;
  onDayHover?: (dayId: string | null) => void;
  onActivityHover?: (activityId: string | null) => void;
}

function TripActivityCard({
  activity,
  onSelect,
  dragHandle,
  onHover,
}: {
  activity: Activity;
  onSelect?: () => void;
  dragHandle?: ReactNode;
  onHover?: (isHovered: boolean) => void;
}) {
  const t = useTranslations();
  const { bg } = useActivityColors(activity.color);
  const title = activity.title.trim() || t("untitledActivity");

  return (
    <article className="group relative overflow-hidden">
      <button
        type="button"
        onClick={onSelect}
        onMouseEnter={() => onHover?.(true)}
        onMouseLeave={() => onHover?.(false)}
        onFocus={() => onHover?.(true)}
        onBlur={() => onHover?.(false)}
        data-no-drag-scroll
        className={cn(
          "hover:bg-interactive-hover focus-visible:ring-ring flex w-full min-w-0 cursor-pointer items-center gap-3 px-4 py-3 text-start focus-visible:ring-2 focus-visible:ring-inset",
          dragHandle && "pe-14"
        )}>
        <span
          aria-hidden="true"
          className={cn("relative size-9 shrink-0 overflow-hidden rounded-full", !activity.imageUrl && bg)}>
          {activity.imageUrl ? (
            <Image
              src={activity.imageUrl}
              alt=""
              width={72}
              height={72}
              className="size-full object-cover"
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
            />
          ) : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 flex-col gap-0.5">
            <Tooltip content={title}>
              <span className="line-clamp-2 wrap-break-word text-sm font-medium">{title}</span>
            </Tooltip>
            {activity.startTime ? (
              <span className="text-muted-foreground text-xs tabular-nums">{activity.startTime}</span>
            ) : null}
          </span>
          {activity.description ? (
            <span className="text-muted-foreground mt-1 block truncate text-xs">{activity.description}</span>
          ) : null}
        </span>
      </button>
      {dragHandle}
    </article>
  );
}

function SortableTripActivity({
  activity,
  onSelect,
  onHover,
}: {
  activity: Activity;
  onSelect: () => void;
  onHover?: (isHovered: boolean) => void;
}) {
  const t = useTranslations();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({
      id: activity.id,
      animateLayoutChanges: () => false,
    });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("relative", isDragging && "opacity-0")}>
      <TripActivityCard
        activity={activity}
        onSelect={onSelect}
        onHover={onHover}
        dragHandle={
          <Tooltip content={t("reorderActivity")}>
            <button
              ref={setActivatorNodeRef}
              type="button"
              aria-label={`${t("reorderActivity")} ${activity.title || t("untitledActivity")}`}
              className="text-muted-foreground hover:bg-interactive-hover focus-visible:ring-ring absolute top-1/2 inset-e-1 inline-flex size-11 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-md active:cursor-grabbing focus-visible:ring-2"
              {...attributes}
              {...listeners}
              onClick={(event) => event.stopPropagation()}>
              <GripVertical size={16} aria-hidden="true" />
            </button>
          </Tooltip>
        }
      />
    </div>
  );
}

interface TripDayProps {
  mobile: boolean;
  highlighted: boolean;
  day: DayPlan;
  dayNumber: number;
  isCollapsed: boolean;
  onCollapsedChange: (isCollapsed: boolean) => void;
  onActivitySelect: (activity: Activity, dayId: string) => void;
  onFallbackAdd: (dayId: string, index: number) => void;
  onDayHover: (dayId: string | null) => void;
  onActivityHover: (activityId: string | null) => void;
}

function TripDay({
  mobile,
  highlighted,
  day,
  dayNumber,
  isCollapsed,
  onCollapsedChange,
  onActivitySelect,
  onFallbackAdd,
  onDayHover = () => {},
  onActivityHover = () => {},
}: TripDayProps) {
  const t = useTranslations();
  const format = useFormatter();
  const { setNodeRef, isOver } = useDroppable({ id: day.id });
  const activityIds = useMemo(() => day.activities.map((activity) => activity.id), [day.activities]);
  const insertIndex = day.activities.length;
  const handleAdd = () => {
    onCollapsedChange(false);
    onFallbackAdd(day.id, insertIndex);
  };

  return (
    <li
      ref={setNodeRef}
      className={cn("bg-card overflow-hidden border-b", isOver && "ring-primary/40 ring-2")}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the date row is a hover target for map highlighting. */}
      <div
        className={cn(
          "flex items-center justify-between gap-3 px-4 py-2",
          highlighted ? "bg-selection" : "bg-muted/60"
        )}
        onMouseEnter={() => onDayHover(day.id)}
        onMouseLeave={() => onDayHover(null)}>
        <div className="flex min-w-0 items-center gap-2">
          <span className="bg-primary text-primary-foreground inline-flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold">
            {dayNumber}
          </span>
          <h2 className="truncate text-sm font-semibold">
            {format.dateTime(new Date(day.id), {
              weekday: "short",
              day: "2-digit",
              month: "short",
              timeZone: "UTC",
            })}
          </h2>
        </div>
        <div className="flex items-center gap-1">
          <Tooltip content={t("addActivity")}>
            <button
              type="button"
              onClick={handleAdd}
              aria-label={t("addActivity")}
              className="hover:bg-interactive-hover focus-visible:ring-ring inline-flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-md px-2 text-sm focus-visible:ring-2">
              <Plus size={15} aria-hidden="true" />
              {mobile && t("addActivity")}
            </button>
          </Tooltip>
          {!mobile && (
            <Tooltip content={isCollapsed ? t("expandDay") : t("collapseDay")}>
              <button
                type="button"
                onClick={() => onCollapsedChange(!isCollapsed)}
                aria-label={isCollapsed ? t("expandDay") : t("collapseDay")}
                aria-expanded={!isCollapsed}
                className="text-muted-foreground hover:bg-interactive-hover hover:text-foreground focus-visible:ring-ring inline-flex size-8 cursor-pointer items-center justify-center rounded-md transition focus-visible:ring-2">
                <ChevronDown
                  className={cn("size-4 transition-transform", isCollapsed && "-rotate-90")}
                  aria-hidden="true"
                />
              </button>
            </Tooltip>
          )}
        </div>
      </div>
      {!isCollapsed ? (
        <div className="border-t divide-y divide-border">
          <SortableContext id={day.id} items={activityIds} strategy={verticalListSortingStrategy}>
            {day.activities.map((activity) => (
              <SortableTripActivity
                key={activity.id}
                activity={activity}
                onSelect={() => onActivitySelect(activity, day.id)}
                onHover={(isHovered) => onActivityHover(isHovered ? activity.id : null)}
              />
            ))}
          </SortableContext>
          {day.activities.length === 0 ? (
            <div className="bg-muted/50 px-3 py-6 text-sm">
              <p className="font-medium">{t("nothingPlannedYet")}</p>
              <p className="text-muted-foreground mt-1 text-xs">{t("addStopHint")}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function TripView({
  mobile = false,
  selectedDayId,
  highlightedDayId,
  onSelectDay,
  days,
  onActivitySelect,
  onActivityMove,
  onFallbackAdd,
  onDayHover = () => {},
  onActivityHover = () => {},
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
  const activeActivity = useMemo(
    () =>
      activeId
        ? draftDays.flatMap((day) => day.activities).find((activity) => activity.id === String(activeId))
        : null,
    [activeId, draftDays]
  );
  const areAllDaysCollapsed = draftDays.length > 0 && collapsedDayIds.size === draftDays.length;
  const toggleAllDays = () => {
    setCollapsedDayIds(areAllDaysCollapsed ? new Set() : new Set(draftDays.map((day) => day.id)));
  };

  const currentDay = draftDays.find((day) => day.id === selectedDayId) ?? draftDays[0];
  const selectedDayButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (mobile && currentDay)
      selectedDayButton.current?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [mobile, currentDay]);
  return (
    <section
      className={cn(
        "relative flex min-h-0 min-w-0 flex-col bg-background",
        mobile ? "w-full" : isItineraryOpen ? "w-[clamp(18rem,32%,30rem)] border-e" : "w-14"
      )}>
      {mobile || isItineraryOpen ? (
        <aside className="flex min-h-0 flex-1 flex-col">
          {mobile ? (
            <fieldset
              aria-label={t("daysLabel")}
              className="flex min-w-0 shrink-0 gap-1 overflow-x-auto border-b p-2">
              {draftDays.map((day) => (
                <button
                  type="button"
                  key={day.id}
                  ref={day.id === currentDay?.id ? selectedDayButton : undefined}
                  aria-pressed={day.id === currentDay?.id}
                  onClick={() => onSelectDay?.(day.id)}
                  className="min-h-11 shrink-0 rounded-md px-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-inset aria-pressed:bg-primary aria-pressed:text-primary-foreground">
                  {format.dateTime(new Date(day.id), {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  })}
                </button>
              ))}
            </fieldset>
          ) : (
            <div className="flex items-center justify-between border-b py-2 px-3">
              <p className="text-sm font-semibold">{t("itinerary")}</p>
              <div className="flex items-center gap-1">
                <Tooltip content={areAllDaysCollapsed ? t("expandAllDays") : t("collapseAllDays")}>
                  <button
                    type="button"
                    onClick={toggleAllDays}
                    aria-label={areAllDaysCollapsed ? t("expandAllDays") : t("collapseAllDays")}
                    className="text-muted-foreground hover:bg-interactive-hover hover:text-foreground focus-visible:ring-ring inline-flex size-8 cursor-pointer items-center justify-center rounded-md transition focus-visible:ring-2">
                    <ChevronDown
                      className={cn("size-4 transition-transform", areAllDaysCollapsed && "-rotate-90")}
                      aria-hidden="true"
                    />
                  </button>
                </Tooltip>
                <Tooltip content={t("hideItinerary")}>
                  <button
                    type="button"
                    onClick={() => setIsItineraryOpen(false)}
                    aria-label={t("hideItinerary")}
                    className="text-muted-foreground hover:bg-interactive-hover hover:text-foreground focus-visible:ring-ring inline-flex size-8 cursor-pointer items-center justify-center rounded-md transition focus-visible:ring-2">
                    <EyeOff size={16} aria-hidden="true" />
                  </button>
                </Tooltip>
              </div>
            </div>
          )}
          <DndContext
            id="trip-itinerary"
            sensors={sensors}
            collisionDetection={containerCollisionDetection}
            modifiers={mobile ? [restrictToVerticalAxis, restrictToWindowEdges] : [restrictToWindowEdges]}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}>
            {draftDays.length > 0 ? (
              <ol
                aria-label={t("daysLabel")}
                className="flex-1 overflow-y-auto [scrollbar-color:var(--border)_transparent] scrollbar-thin [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-1">
                {draftDays.map(
                  (day, dayIndex) =>
                    (!mobile || day.id === currentDay?.id) && (
                      <TripDay
                        mobile={mobile}
                        highlighted={day.id === highlightedDayId}
                        key={day.id}
                        day={day}
                        dayNumber={dayIndex + 1}
                        isCollapsed={!mobile && collapsedDayIds.has(day.id)}
                        onCollapsedChange={(isCollapsed) => {
                          setCollapsedDayIds((previous) => {
                            const next = new Set(previous);
                            if (isCollapsed) next.add(day.id);
                            else next.delete(day.id);
                            return next;
                          });
                        }}
                        onActivitySelect={onActivitySelect}
                        onFallbackAdd={onFallbackAdd}
                        onDayHover={onDayHover}
                        onActivityHover={onActivityHover}
                      />
                    )
                )}
              </ol>
            ) : (
              <div className="m-4 rounded-lg border border-dashed p-5 text-center">
                <List className="text-muted-foreground mx-auto mb-3" size={20} aria-hidden="true" />
                <p className="text-sm font-semibold">{t("itineraryStartsWithDates")}</p>
                <p className="text-muted-foreground mt-1 text-xs">{t("chooseTripDatesHint")}</p>
              </div>
            )}
            <DragOverlay>
              {activeActivity ? (
                <div inert aria-hidden="true">
                  <TripActivityCard activity={activeActivity} />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </aside>
      ) : (
        <button
          type="button"
          onClick={() => setIsItineraryOpen(true)}
          className="hover:bg-interactive-hover focus-visible:ring-ring m-1 grid size-11 place-items-center rounded-md focus-visible:ring-2">
          <List size={16} aria-hidden="true" />
          <span className="sr-only">{t("showItinerary")}</span>
        </button>
      )}
    </section>
  );
}
