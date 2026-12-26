"use client";

import { useTranslations } from "next-intl";
import type { MouseEvent as ReactMouseEvent } from "react";
import { memo, useCallback, useRef } from "react";

import type { Stay } from "@/features/activity/lib/stays";
import type { Itinerary } from "@/features/activity/types";
import type { ActivityDestination, ActivityMove } from "@/features/events/lib/planOperations";

import { ActivityDrag } from "../components/ActivityDrag";
import { DaySection } from "../components/DaySection";
import { IdeasSection } from "../components/IdeasSection";
import { useToday } from "../hooks/useToday";
import type { Voting } from "../hooks/useVoting";

interface BoardProps extends Itinerary {
  stays: Stay[];
  voting?: Voting;
  onActivityMove: (activityId: string, destination: ActivityDestination) => void;
  onIdeasPlan: (moves: ActivityMove[]) => void;
}

const isInteractiveElement = (el: EventTarget | null): boolean =>
  el instanceof Element && el.closest("button, [data-no-drag-scroll]") !== null;

const columnStyles = "w-[clamp(16rem,28vw,22rem)] shrink-0 scroll-ms-3";

// During the trip, a long board opens on the current day. Today is null until the browser renders.
const scrollIntoStart = (column: HTMLLIElement | null) =>
  column?.scrollIntoView({ block: "nearest", inline: "start" });

export const BoardView = memo(function Board({
  days,
  ideas,
  stays,
  voting,
  onActivityMove,
  onIdeasPlan,
}: BoardProps) {
  const t = useTranslations();
  const boardRef = useRef<HTMLUListElement>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  const today = useToday();

  // Ends a drag scroll that is still running when the board unmounts.
  const attachBoard = useCallback((board: HTMLUListElement) => {
    boardRef.current = board;
    return () => {
      dragCleanupRef.current?.();
      boardRef.current = null;
    };
  }, []);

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
    <ActivityDrag id="activity-board" days={days} ideas={ideas} onActivityMove={onActivityMove}>
      <ul
        ref={attachBoard}
        aria-label={t("daysLabel")}
        onMouseDown={handleMouseDown}
        className="bg-muted m-0 flex h-full min-w-0 flex-1 list-none items-start gap-4 overflow-auto p-3 select-none">
        <li className={columnStyles}>
          <IdeasSection
            days={days}
            ideas={ideas}
            voting={voting}
            onActivityMove={onActivityMove}
            onIdeasPlan={onIdeasPlan}
          />
        </li>
        {days.map((day, dayIndex) => (
          <li key={day.id} ref={day.id === today ? scrollIntoStart : undefined} className={columnStyles}>
            <DaySection day={day} dayNumber={dayIndex + 1} stays={stays} />
          </li>
        ))}
      </ul>
    </ActivityDrag>
  );
});
