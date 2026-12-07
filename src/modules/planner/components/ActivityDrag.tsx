"use client";

import { DndContext, DragOverlay, useDroppable } from "@dnd-kit/core";
import { restrictToWindowEdges } from "@dnd-kit/modifiers";
import { SortableContext, useSortable } from "@dnd-kit/sortable";
import Image from "next/image";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { createContext, useContext, useState } from "react";
import { getActivityEndTime } from "@/features/activity/lib/schedule";
import type { Activity, DayPlan } from "@/features/activity/types";
import type { ActivityDestination } from "@/features/events/lib/planOperations";
import { IconButton } from "@/ui/components/button";
import { GripVertical, MapPin, surfaceStyles } from "@/ui/components/display";
import { cn } from "@/ui/utils/cn";
import { useDragHandlers } from "../hooks/useDragHandlers";
import { activityCollisionDetection } from "../lib/dragUtils";
import { ActivityDialogTrigger } from "./ActivityDialog";

const DropDestination = createContext<ActivityDestination | null>(null);

export function ActivityDrag({
  id,
  days,
  onActivityMove,
  children,
}: {
  id: string;
  days: DayPlan[];
  onActivityMove?: (activityId: string, destination: ActivityDestination) => void;
  children: ReactNode;
}) {
  const t = useTranslations();
  const { activeId, destination, sensors, handleDragStart, handleDragOver, handleDragEnd, handleDragCancel } =
    useDragHandlers(days, { onActivityMove });
  const activeActivity = activeId
    ? days.flatMap((day) => day.activities).find((activity) => activity.id === activeId)
    : undefined;

  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={activityCollisionDetection}
      modifiers={[restrictToWindowEdges]}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}>
      <DropDestination.Provider value={destination}>{children}</DropDestination.Provider>
      <DragOverlay dropAnimation={null} style={{ pointerEvents: "none" }}>
        {activeActivity && (
          <div
            inert
            aria-hidden="true"
            className={surfaceStyles({
              elevation: "floating",
              className: "flex items-center gap-1 p-2 ps-3 opacity-90",
            })}>
            <ActivityContent
              activity={activeActivity}
              title={activeActivity.title.trim() || t("untitledActivity")}
            />
            <span className="grid size-11 shrink-0 place-items-center text-muted-foreground">
              <GripVertical className="size-4" />
            </span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

export function ActivityList({
  day,
  collapsed = false,
  layout = "list",
}: {
  day: DayPlan;
  collapsed?: boolean;
  layout?: "list" | "board";
}) {
  const t = useTranslations();
  const destination = useContext(DropDestination);
  const { setNodeRef } = useDroppable({ id: day.id });
  const activities = collapsed ? [] : day.activities;
  const showIndicator = destination?.toDayId === day.id;

  return (
    <div data-testid="day-scroll" className="divide-y">
      <SortableContext id={day.id} items={activities.map((activity) => activity.id)}>
        {activities.map((activity) => (
          <ActivityCard
            key={activity.id}
            activity={activity}
            layout={layout}
            insertBefore={showIndicator && destination.beforeActivityId === activity.id}
          />
        ))}
      </SortableContext>
      <div ref={setNodeRef} className="relative min-h-4">
        {showIndicator && !destination.beforeActivityId && <DropIndicator />}
        {!collapsed && activities.length === 0 && (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">{t("nothingPlannedYet")}</p>
        )}
      </div>
    </div>
  );
}

function ActivityCard({
  activity,
  insertBefore,
  layout,
}: {
  activity: Activity;
  insertBefore: boolean;
  layout: "list" | "board";
}) {
  const t = useTranslations();
  const title = activity.title.trim() || t("untitledActivity");
  const reorder = t("reorderActivity");
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useSortable({
    id: activity.id,
  });
  const { ...keyboardListeners } = listeners ?? {};

  return (
    <article
      ref={setNodeRef}
      data-no-drag-scroll
      onPointerDown={(event) => listeners?.onPointerDown?.(event)}
      className={cn(
        "relative flex min-w-0 cursor-grab items-center gap-1 pe-2 touch-pan-y active:cursor-grabbing",
        layout === "board"
          ? "rounded-lg border border-border bg-muted/30 hover:border-foreground/25 focus:border-foreground/25 my-2 **:data-drop-indicator:-top-1"
          : "bg-card hover:bg-interactive-hover focus-within:bg-interactive-hover",
        isDragging && "opacity-50"
      )}>
      {insertBefore && <DropIndicator />}
      <ActivityDialogTrigger
        payload={{ activityId: activity.id }}
        className="flex min-w-0 flex-1 cursor-pointer rounded-md py-2 ps-3 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
        <ActivityContent activity={activity} title={title} />
      </ActivityDialogTrigger>
      <IconButton
        icon="GripVertical"
        tooltip={reorder}
        label={`${reorder}: ${title}`}
        ref={setActivatorNodeRef}
        {...attributes}
        onKeyDown={(event) => keyboardListeners.onKeyDown?.(event)}
        data-testid="activity-drag-handle"
        className="size-4 min-h-8 min-w-8 cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
      />
    </article>
  );
}

function ActivityContent({ activity, title }: { activity: Activity; title: string }) {
  const endTime =
    activity.startTime && activity.duration !== undefined
      ? getActivityEndTime(activity.startTime, String(activity.duration))
      : "";

  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-muted">
        <MapPin className="col-start-1 row-start-1 size-4 text-muted-foreground" />
        {activity.imageUrl && <ActivityImage key={activity.imageUrl} src={activity.imageUrl} />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-sm font-medium" title={title}>
          {title}
        </span>
        {(activity.address || (activity.startTime && endTime)) && (
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            {activity.startTime && endTime && (
              <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 tabular-nums">
                {activity.startTime}–{endTime}
              </span>
            )}
            {activity.address && (
              <span
                className="min-w-0 truncate text-[11px] text-muted-foreground/80"
                title={activity.address}>
                {activity.address}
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

function DropIndicator() {
  return (
    <span
      aria-hidden="true"
      data-drop-indicator
      className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 -translate-y-1/2 bg-current text-teal-700 before:absolute before:inset-s-0 before:top-1/2 before:size-1.5 before:-translate-y-1/2 before:rounded-sm before:bg-current after:absolute after:inset-e-0 after:top-1/2 after:size-1.5 after:-translate-y-1/2 after:rounded-sm after:bg-current dark:text-teal-300"
    />
  );
}
