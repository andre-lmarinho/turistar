"use client";

import { useTranslations } from "next-intl";
import type { MouseEvent as ReactMouseEvent } from "react";
import { memo, useEffect, useRef } from "react";

import type { DayPlan } from "@/features/activity/types";
import type { ActivityDestination } from "@/features/events/lib/planOperations";

import { ActivityDrag } from "../components/ActivityDrag";
import { DaySection } from "../components/DaySection";
import { useToday } from "../hooks/useToday";

interface BoardProps {
  days: DayPlan[];
  onActivityMove?: (activityId: string, destination: ActivityDestination) => void;
}

const isInteractiveElement = (el: EventTarget | null): boolean =>
  el instanceof Element &&
  el.closest(
    'button, a, input, textarea, select, [role="button"], [draggable="true"], [data-no-drag-scroll]'
  ) !== null;

export const BoardView = memo(function Board({ days, onActivityMove }: BoardProps) {
  const t = useTranslations();
  const boardRef = useRef<HTMLUListElement>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  const today = useToday();
  const todayRef = useRef<HTMLLIElement>(null);

  // During the trip, a long board opens on the current day.
  // biome-ignore lint/correctness/useExhaustiveDependencies: today is null until the browser renders.
  useEffect(() => {
    todayRef.current?.scrollIntoView({ block: "nearest", inline: "start" });
  }, [today]);

  // Cleanup event listeners on unmount
  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
    };
  }, []);

  // Drag scroll on non-interactive areas
  const handleMouseDown = (e: ReactMouseEvent<HTMLUListElement>) => {
    if (e.button !== 0 || isInteractiveElement(e.target)) return;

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
    <ActivityDrag id="activity-board" days={days} onActivityMove={onActivityMove}>
      <ul
        ref={boardRef}
        aria-label={t("daysLabel")}
        onMouseDown={handleMouseDown}
        className="bg-muted m-0 flex h-full min-w-0 flex-1 list-none items-start gap-4 overflow-auto p-3 select-none">
        {days.map((day, dayIndex) => (
          <li
            key={day.id}
            ref={day.id === today ? todayRef : undefined}
            className="w-[clamp(16rem,28vw,22rem)] shrink-0 scroll-ms-3">
            <DaySection day={day} dayNumber={dayIndex + 1} />
          </li>
        ))}
      </ul>
    </ActivityDrag>
  );
});
