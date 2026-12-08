"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { MouseEvent as ReactMouseEvent } from "react";
import { memo, useEffect, useRef } from "react";

import type { DayPlan } from "@/features/activity/types";
import type { ActivityDestination } from "@/features/events/lib/planOperations";
import { Plus } from "@/ui/components/display";

import { ActivityDialogTrigger } from "../components/ActivityDialog";
import { ActivityDrag, ActivityList } from "../components/ActivityDrag";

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
  const boardRef = useRef<HTMLUListElement>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);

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
        className="bg-muted m-0 flex h-full min-w-0 flex-1 list-none items-start gap-4 overflow-auto p-4 select-none md:p-5">
        {!days.length && (
          <li className="m-auto text-center">
            <p className="text-base/6 font-semibold">{t("itineraryStartsWithDates")}</p>
            <p className="mt-1 text-pretty text-sm/5 text-muted-foreground">{t("chooseTripDatesHint")}</p>
          </li>
        )}
        {days.map((day, dayIndex) => (
          <li key={day.id} className="w-[clamp(16rem,28vw,22rem)] shrink-0">
            <DayColumn day={day} dayNumber={dayIndex + 1} />
          </li>
        ))}
      </ul>
    </ActivityDrag>
  );
});
export const DayColumn = memo(function DayColumn({ day, dayNumber }: DayColumnProps) {
  const t = useTranslations();
  const format = useFormatter();
  return (
    <section className="bg-muted/60 flex flex-col rounded-xl">
      <div className="flex items-center gap-2 border-b p-3">
        {dayNumber ? (
          <span className="bg-primary text-primary-foreground inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-xs font-semibold tabular-nums">
            {dayNumber}
          </span>
        ) : null}
        <h2 className="min-w-0 wrap-anywhere text-sm/5 font-semibold">
          {format.dateTime(new Date(day.id), {
            weekday: "short",
            day: "2-digit",
            month: "short",
            timeZone: "UTC",
          })}
        </h2>
      </div>

      <ActivityList day={day} layout="board" />

      <div className="border-t px-2 py-2">
        <ActivityDialogTrigger
          payload={{ dayId: day.id }}
          data-testid="add-activity"
          className="bg-card hover:bg-interactive-hover text-foreground flex w-full cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-2 text-left text-sm font-medium transition active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100">
          <Plus size={18} aria-hidden="true" />
          <span>{t("addActivity")}</span>
        </ActivityDialogTrigger>
      </div>
    </section>
  );
});

BoardView.displayName = "BoardView";
export default BoardView;
