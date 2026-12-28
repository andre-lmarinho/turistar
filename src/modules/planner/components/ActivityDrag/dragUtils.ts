import type { CollisionDetection, UniqueIdentifier } from "@dnd-kit/core";
import { closestCenter, pointerWithin } from "@dnd-kit/core";
import type { ActivityGroup } from "@/features/activity/types";
import type { ActivityDestination } from "@/features/events/lib/planOperations";

export function getActivityDestination(
  groups: ActivityGroup[],
  activityId: string,
  targetId: UniqueIdentifier | undefined,
  keyboard: boolean
): ActivityDestination | null {
  if (targetId === undefined || targetId === activityId) return null;

  const source = groups.find((group) => group.activities.some((activity) => activity.id === activityId));
  const destination = groups.find(
    (group) => group.id === targetId || group.activities.some((activity) => activity.id === targetId)
  );
  if (!source || !destination) return null;

  const { activities } = destination;
  const from = activities.findIndex((activity) => activity.id === activityId);
  const target = activities.findIndex((activity) => activity.id === targetId);
  // Keyboard moves down past the focused row; pointer drops insert before the hovered row.
  const after = keyboard && from !== -1 && from < target;
  const beforeActivityId = activities[after ? target + 1 : target]?.id;
  if (source === destination && activities[from + 1]?.id === beforeActivityId) return null;

  return { toDayId: destination.id, beforeActivityId };
}

export const activityCollisionDetection: CollisionDetection = (args) => {
  if (args.pointerCoordinates) return pointerWithin(args);

  // Keyboard coordinates align the top-left edges, even for the short end-of-list drop zone.
  const { top, left } = args.collisionRect;
  const aligned = args.droppableContainers.find(({ id }) => {
    const rect = args.droppableRects.get(id);
    return rect?.top === top && rect.left === left;
  });
  return aligned ? [{ id: aligned.id }] : closestCenter(args);
};
