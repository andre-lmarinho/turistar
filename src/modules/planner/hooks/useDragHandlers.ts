"use client";

import type { DragEndEvent, DragOverEvent, DragStartEvent } from "@dnd-kit/core";
import { KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useState } from "react";
import type { ActivityGroup } from "@/features/activity/types";
import type { ActivityDestination } from "@/features/events/lib/planOperations";
import { getActivityDestination } from "../lib/dragUtils";

export function useDragHandlers(
  groups: ActivityGroup[],
  onActivityMove: (activityId: string, destination: ActivityDestination) => void
) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hover, setHover] = useState<DragOverEvent | null>(null);
  const destination = hover
    ? getActivityDestination(
        groups,
        String(hover.active.id),
        hover.over?.id,
        hover.activatorEvent.type === "keydown"
      )
    : null;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
    setHover(null);
  }

  function handleDragCancel() {
    setActiveId(null);
    setHover(null);
  }

  function handleDragEnd({ active, over, activatorEvent }: DragEndEvent) {
    handleDragCancel();
    const activityId = String(active.id);
    const target = getActivityDestination(groups, activityId, over?.id, activatorEvent.type === "keydown");
    if (target) onActivityMove(activityId, target);
  }

  return {
    destination,
    activeId,
    sensors,
    handleDragStart,
    handleDragOver: setHover,
    handleDragEnd,
    handleDragCancel,
  };
}
