"use client";

import { DndContext, DragOverlay, useDroppable } from "@dnd-kit/core";
import { restrictToWindowEdges } from "@dnd-kit/modifiers";
import { SortableContext, useSortable } from "@dnd-kit/sortable";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { createContext, useContext } from "react";
import { activityGroups } from "@/features/activity/lib/dayOperations";
import { type Activity, type ActivityGroup, IDEAS_ID, type Itinerary } from "@/features/activity/types";
import type { ActivityDestination } from "@/features/events/lib/planOperations";
import { ActivityContent } from "@/modules/planner/components/ActivityContent";
import { ActivityDialogTrigger } from "@/modules/planner/components/ActivityDialog/ActivityDialog";
import { ExploreDialogTrigger } from "@/modules/planner/components/ExploreDialog";
import { useNow } from "@/modules/planner/hooks/useToday";
import { directionsUrl } from "@/modules/planner/lib/directions";
import { Button, buttonStyles, IconButton } from "@/ui/components/button";
import { GripVertical, surfaceStyles } from "@/ui/components/display";
import { cn } from "@/ui/utils/cn";
import { activityCollisionDetection } from "./dragUtils";
import { NO_PROGRESS, tripProgress } from "./tripProgress";
import { useDragHandlers } from "./useDragHandlers";

const DropDestination = createContext<ActivityDestination | null>(null);
const Progress = createContext(NO_PROGRESS);

export function ActivityDrag({
  id,
  days,
  ideas,
  onActivityMove,
  children,
}: Itinerary & {
  id: string;
  onActivityMove: (activityId: string, destination: ActivityDestination) => void;
  children: ReactNode;
}) {
  const groups = activityGroups({ days, ideas });
  const { activeId, destination, sensors, handleDragStart, handleDragOver, handleDragEnd, handleDragCancel } =
    useDragHandlers(groups, onActivityMove);
  const progress = tripProgress(days, useNow());
  const activeActivity = activeId
    ? groups.flatMap((group) => group.activities).find((activity) => activity.id === activeId)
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
      <Progress.Provider value={progress}>
        <DropDestination.Provider value={destination}>{children}</DropDestination.Provider>
      </Progress.Provider>
      <DragOverlay dropAnimation={null} style={{ pointerEvents: "none" }}>
        {activeActivity && (
          <div
            inert
            aria-hidden="true"
            className={surfaceStyles({
              elevation: "floating",
              className: "flex items-center gap-1 p-2 ps-3 opacity-90",
            })}>
            <ActivityContent activity={activeActivity} />
            <span className="grid size-8.5 shrink-0 place-items-center text-muted-foreground">
              <GripVertical className="size-4" />
            </span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

type ActivityListProps = {
  group: ActivityGroup;
  showExplore?: boolean;
  /** The only list in view, so adding to it is the main action. */
  single?: boolean;
  /** What to do with an activity without opening it. */
  renderAction?: (activity: Activity) => ReactNode;
};

export function ActivityList({ group, single = false, renderAction, showExplore = true }: ActivityListProps) {
  const t = useTranslations();
  const destination = useContext(DropDestination);
  const { next } = useContext(Progress);
  // One main action at a time: the way to the next activity comes before a new one.
  const addFirst = single && !(next && group.activities.includes(next) && directionsUrl(next));
  const { setNodeRef } = useDroppable({ id: group.id });
  const showIndicator = destination?.toDayId === group.id;

  return (
    <div data-testid="day-scroll" className="divide-y">
      <SortableContext id={group.id} items={group.activities.map((activity) => activity.id)}>
        {group.activities.map((activity) => (
          <ActivityCard
            key={activity.id}
            activity={activity}
            insertBefore={showIndicator && destination.beforeActivityId === activity.id}
            action={renderAction?.(activity)}
          />
        ))}
      </SortableContext>
      <div ref={setNodeRef} className="relative flex flex-wrap gap-1 p-2">
        {showIndicator && !destination.beforeActivityId && <DropIndicator />}
        <ActivityDialogTrigger
          payload={{ dayId: group.id }}
          render={<Button icon="Plus" variant={addFirst ? "primary" : "ghost"} />}
          data-testid="add-activity"
          className={cn("grow", !addFirst && "justify-start")}>
          {t(group.id === IDEAS_ID ? "addIdea" : "addActivity")}
        </ActivityDialogTrigger>
        {showExplore && (
          <ExploreDialogTrigger
            payload={{ dayId: group.id }}
            render={<Button icon="Compass" variant="ghost" />}>
            {t("exploreAction")}
          </ExploreDialogTrigger>
        )}
      </div>
    </div>
  );
}

type ActivityCardProps = { activity: Activity; insertBefore: boolean; action?: ReactNode };

function ActivityCard({ activity, insertBefore, action }: ActivityCardProps) {
  const t = useTranslations();
  const reorder = t("reorderActivity");
  const { past, next } = useContext(Progress);
  const isNext = activity === next;
  const directions = isNext ? directionsUrl(activity) : null;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useSortable({
    id: activity.id,
  });

  return (
    <article
      ref={setNodeRef}
      data-no-drag-scroll
      onPointerDown={(event) => listeners?.onPointerDown?.(event)}
      className={cn(
        "relative flex min-w-0 cursor-grab flex-wrap items-center gap-1 pe-2 touch-pan-y active:cursor-grabbing",
        "bg-card hover:bg-interactive-hover focus-within:bg-interactive-hover",
        isDragging && "opacity-50"
      )}>
      {insertBefore && <DropIndicator />}
      <ActivityDialogTrigger
        payload={{ activityId: activity.id }}
        className="flex min-w-0 flex-1 cursor-pointer rounded-md py-2 ps-3 text-start focus-visible:outline-1 focus-visible:-outline-offset-2 focus-visible:outline-ring">
        <ActivityContent
          activity={activity}
          label={isNext ? t("nextActivity") : undefined}
          past={past.has(activity.id)}
        />
      </ActivityDialogTrigger>
      <IconButton
        icon="GripVertical"
        tooltip={reorder}
        label={`${reorder}: ${activity.title}`}
        ref={setActivatorNodeRef}
        {...attributes}
        onKeyDown={(event) => listeners?.onKeyDown?.(event)}
        data-testid="activity-drag-handle"
        className="size-4 min-h-8 min-w-8 cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
      />
      {directions && (
        <a
          href={directions}
          target="_blank"
          rel="noopener noreferrer"
          draggable={false}
          onPointerDown={(event) => event.stopPropagation()}
          className={buttonStyles({ className: "mb-3 ms-3 me-1 basis-full" })}>
          {t("directions")}
        </a>
      )}
      {action}
    </article>
  );
}

function DropIndicator() {
  return (
    <span
      aria-hidden="true"
      data-drop-indicator
      className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 -translate-y-1/2 bg-current text-ring before:absolute before:inset-s-0 before:top-1/2 before:size-1.5 before:-translate-y-1/2 before:rounded-sm before:bg-current after:absolute after:inset-e-0 after:top-1/2 after:size-1.5 after:-translate-y-1/2 after:rounded-sm after:bg-current"
    />
  );
}
