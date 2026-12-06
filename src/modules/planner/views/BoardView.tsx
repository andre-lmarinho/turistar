"use client";

import { DndContext, DragOverlay, useDroppable } from "@dnd-kit/core";
import { restrictToWindowEdges } from "@dnd-kit/modifiers";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import type { MouseEvent as ReactMouseEvent } from "react";
import { memo, useEffect, useMemo, useRef } from "react";

import type { Activity, DayPlan } from "@/features/activity/types";
import type { ActivityDestination } from "@/features/events/lib/planOperations";
import { useDragHandlers } from "@/modules/planner/hooks/useDragHandlers";
import { containerCollisionDetection } from "@/modules/planner/lib/dragUtils";
import { DollarSign, GripVertical, Hourglass, Plus } from "@/ui/components/display";
import { Tooltip } from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";

import { ActivityDialogTrigger } from "../components/ActivityDialog";

interface BoardProps {
  days: DayPlan[];
  onActivityMove?: (activityId: string, destination: ActivityDestination) => void;
}

interface DayColumnProps {
  day: DayPlan;
  dayNumber?: number;
}

const isInteractiveElement = (el: EventTarget | null): boolean =>
  el instanceof Element &&
  el.closest(
    'button, a, input, textarea, select, [role="button"], [draggable="true"], [data-no-drag-scroll]'
  ) !== null;

export const BoardView = memo(function Board({ days, onActivityMove }: BoardProps) {
  const t = useTranslations();
  const {
    previewDays: draftDays,
    activeId,
    sensors,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
    handleDragCancel,
  } = useDragHandlers(days, { onActivityMove });
  const boardRef = useRef<HTMLUListElement>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  // Cleanup event listeners on unmount
  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
    };
  }, []);

  // Get active activity for drag overlay
  const activeActivity = useMemo(() => {
    if (!activeId) return null;
    return draftDays.flatMap((day) => day.activities).find((activity) => activity.id === String(activeId));
  }, [activeId, draftDays]);

  // Drag scroll on non-interactive areas
  const handleMouseDown = (e: ReactMouseEvent<HTMLUListElement>) => {
    if (activeId) return;
    if (isInteractiveElement(e.target)) return;

    const startX = e.clientX;
    const scrollLeft = boardRef.current?.scrollLeft || 0;

    const handleMouseMove = (e: globalThis.MouseEvent) => {
      if (boardRef.current) {
        boardRef.current.scrollLeft = scrollLeft + (startX - e.clientX);
      }
    };

    const handleMouseUp = () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      dragCleanupRef.current = null;
    };

    dragCleanupRef.current = handleMouseUp;
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  return (
    <DndContext
      id="activity-board"
      sensors={sensors}
      collisionDetection={containerCollisionDetection}
      modifiers={[restrictToWindowEdges]}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}>
      <ul
        ref={boardRef}
        aria-label={t("daysLabel")}
        onMouseDown={handleMouseDown}
        className="bg-muted m-0 flex h-full min-w-0 flex-1 list-none items-start gap-4 overflow-auto p-4 select-none md:p-5">
        {!draftDays.length && (
          <li className="m-auto text-center">
            <p className="font-semibold">{t("itineraryStartsWithDates")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("chooseTripDatesHint")}</p>
          </li>
        )}
        {draftDays.map((day, dayIndex) => (
          <li key={day.id} className="w-[clamp(16rem,28vw,22rem)] shrink-0">
            <DayColumn day={day} dayNumber={dayIndex + 1} />
          </li>
        ))}
      </ul>

      <DragOverlay>
        {activeActivity && (
          <div
            inert
            aria-hidden="true"
            className="bg-popover pointer-events-none origin-bottom rotate-2 cursor-grabbing rounded-xl border shadow-lg opacity-95 backdrop-blur-md">
            <ActivityCardContent activity={activeActivity} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
});
function ActivityCardContent({
  activity,
  hasDragHandle = false,
}: {
  activity: Activity;
  hasDragHandle?: boolean;
}) {
  const t = useTranslations();
  const { title, duration, budget, imageUrl } = activity;
  const format = useFormatter();

  const durationValue = duration ?? 0;
  const budgetValue = budget ?? 0;

  return (
    <div className="relative flex w-full cursor-grab items-start gap-3 overflow-hidden rounded-lg border bg-card p-3 text-start hover:shadow-sm">
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt=""
          width={96}
          height={96}
          className="size-12 shrink-0 rounded-md object-cover"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      ) : null}
      <div className={cn("min-w-0 flex-1", hasDragHandle && "pe-8")}>
        <h3 className="line-clamp-3 wrap-break-word text-sm font-semibold leading-5">
          {title.trim() ? title : t("untitledActivity")}
        </h3>
        {activity.description ? (
          <p className="text-muted-foreground mt-1 line-clamp-2 text-xs leading-4">{activity.description}</p>
        ) : null}
        {durationValue > 0 || budgetValue > 0 ? (
          <div className="text-muted-foreground mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {durationValue > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <Hourglass size={13} aria-hidden="true" />
                <span>{durationValue}h</span>
              </span>
            ) : null}
            {budgetValue > 0 ? (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <DollarSign size={13} aria-hidden="true" />
                <span>{format.number(budgetValue)}</span>
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

const DraggableCard = memo(function DraggableCard({ activity }: { activity: Activity }) {
  const t = useTranslations();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({
      id: activity.id,
      animateLayoutChanges: () => false,
    });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "relative list-none transition-opacity duration-200 motion-reduce:transition-none",
        isDragging ? "cursor-grabbing" : "cursor-grab"
      )}
      data-no-drag-scroll
      onPointerDown={(event) => {
        if (event.pointerType === "mouse") listeners?.onPointerDown?.(event);
      }}>
      <article className={cn("group relative", isDragging && "opacity-0")}>
        <ActivityDialogTrigger
          payload={{ activityId: activity.id }}
          className="focus-visible:ring-ring w-full rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-offset-2">
          <ActivityCardContent activity={activity} hasDragHandle />
        </ActivityDialogTrigger>
        <Tooltip content={t("reorderActivity")}>
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`${t("reorderActivity")} ${activity.title || t("untitledActivity")}`}
            className="text-muted-foreground hover:bg-interactive-hover focus-visible:ring-ring absolute top-1 inset-e-1 inline-flex size-11 cursor-grab touch-none items-center justify-center rounded-md focus-visible:ring-2 active:cursor-grabbing">
            <GripVertical className="size-4" aria-hidden="true" />
          </button>
        </Tooltip>
      </article>
      {isDragging && (
        <div className="bg-selection border-primary absolute inset-0 rounded-xl border-2 border-dashed" />
      )}
    </div>
  );
});

export const DayColumn = memo(function DayColumn({ day, dayNumber }: DayColumnProps) {
  const t = useTranslations();
  const format = useFormatter();
  const { setNodeRef, isOver } = useDroppable({
    id: day.id,
  });

  const activityIds = useMemo(() => day.activities.map((a) => a.id), [day.activities]);

  return (
    <section
      ref={setNodeRef}
      className={cn("bg-muted/60 flex flex-col rounded-xl", isOver && "ring-primary/40 shadow-md ring-2")}>
      <div className="flex items-center gap-2 border-b px-3 py-3">
        {dayNumber ? (
          <span className="bg-primary text-primary-foreground inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold tabular-nums">
            {dayNumber}
          </span>
        ) : null}
        <h2 className="truncate text-sm font-semibold">
          {format.dateTime(new Date(day.id), {
            weekday: "short",
            day: "2-digit",
            month: "short",
            timeZone: "UTC",
          })}
        </h2>
      </div>

      {/* Activities */}
      <div data-testid="day-scroll" className="space-y-2 p-2">
        {!day.activities.length && (
          <p className="px-2 py-4 text-sm text-muted-foreground">{t("nothingPlannedYet")}</p>
        )}
        <SortableContext id={day.id} items={activityIds} strategy={verticalListSortingStrategy}>
          {day.activities.map((activity) => (
            <DraggableCard key={activity.id} activity={activity} />
          ))}
        </SortableContext>
      </div>

      <div className="border-t px-2 py-2">
        <ActivityDialogTrigger
          payload={{ dayId: day.id }}
          data-testid="add-activity"
          className="bg-card hover:bg-interactive-hover text-foreground flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-left text-sm font-medium transition active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100">
          <Plus size={18} aria-hidden="true" />
          <span>{t("addActivity")}</span>
        </ActivityDialogTrigger>
      </div>
    </section>
  );
});

BoardView.displayName = "BoardView";
export default BoardView;
