"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import type { DayPlan } from "@/features/activity/types";
import type { ActivityDestination } from "@/features/events/lib/planOperations";
import { IconButton } from "@/ui/components/button";
import { cn } from "@/ui/utils/cn";

import { ActivityDrag } from "../components/ActivityDrag";
import { DayNavigation } from "../components/DayNavigation";
import { DaySection } from "../components/DaySection";

/** The map keeps its places clear of this panel. */
export const ITINERARY_PANEL_ID = "trip-itinerary-panel";

const panelWidth = "md:[--itinerary-width:clamp(18rem,28vw,27rem)]";

interface TripViewProps {
  days: DayPlan[];
  /** Shows on top of the days until the trip has an activity. */
  emptyState?: ReactNode;
  selectedDayId: string | null;
  onSelectDay: (dayId: string | null) => void;
  onActivityMove: (activityId: string, destination: ActivityDestination) => void;
}

export function TripView({ days, emptyState, selectedDayId, onSelectDay, onActivityMove }: TripViewProps) {
  const t = useTranslations();
  const start = days.every((day) => !day.activities.length) ? emptyState : null;
  const [itineraryOpen, setItineraryOpen] = useState(true);

  return (
    <>
      <div
        id={ITINERARY_PANEL_ID}
        className={cn(
          panelWidth,
          "flex min-h-0 min-w-0 w-full flex-col",
          "md:absolute md:inset-y-3 md:inset-s-3 md:z-10 md:w-(--itinerary-width) md:overflow-hidden md:rounded-xl md:border md:shadow-md",
          !itineraryOpen && "md:hidden"
        )}>
        <section
          aria-label={t("itinerary")}
          className="flex min-h-0 min-w-0 w-full flex-1 flex-col bg-muted md:bg-card">
          <DayNavigation days={days} selectedDayId={selectedDayId} onSelectDay={onSelectDay} />
          <ActivityDrag id="trip-itinerary" days={days} onActivityMove={onActivityMove}>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-2 scrollbar-thin [scrollbar-color:var(--border)_transparent]">
              {start}
              <ol aria-label={t("daysLabel")} className="space-y-3">
                {days.map((day, index) =>
                  selectedDayId === null || day.id === selectedDayId ? (
                    <li key={day.id}>
                      <DaySection
                        day={day}
                        dayNumber={index + 1}
                        single={!start && (days.length === 1 || day.id === selectedDayId)}
                      />
                    </li>
                  ) : null
                )}
              </ol>
            </div>
          </ActivityDrag>
        </section>
      </div>

      <IconButton
        icon={itineraryOpen ? "ChevronLeft" : "ChevronRight"}
        label={t(itineraryOpen ? "hideItinerary" : "showItinerary")}
        aria-controls={ITINERARY_PANEL_ID}
        aria-expanded={itineraryOpen}
        onClick={() => setItineraryOpen((open) => !open)}
        className={cn(
          panelWidth,
          "hidden z-2 border-border bg-popover text-muted-foreground shadow-sm hover:text-primary md:absolute md:top-7 md:inline-flex",
          itineraryOpen
            ? "rounded-none rounded-e-md md:inset-s-[calc(var(--itinerary-width)+0.5rem)]"
            : "md:inset-s-3"
        )}
      />
    </>
  );
}
