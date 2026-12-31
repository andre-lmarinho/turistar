"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import type { Stay } from "@/features/activity/lib/stays";
import { IDEAS_ID, type Itinerary } from "@/features/activity/types";
import type { ActivityDestination, ActivityMove } from "@/features/events/lib/planOperations";
import { ActivityDrag } from "@/modules/planner/components/ActivityDrag/ActivityDrag";
import { DayNavigation } from "@/modules/planner/components/DayNavigation";
import { DaySection } from "@/modules/planner/components/DaySection";
import { ExploreDialogTrigger } from "@/modules/planner/components/ExploreDialog";
import { IdeasSection } from "@/modules/planner/components/IdeasSection/IdeasSection";
import type { Voting } from "@/modules/planner/hooks/useVoting";
import { Button, IconButton } from "@/ui/components/button";
import { cn } from "@/ui/utils/cn";

/** The map keeps its places clear of this panel. */
export const ITINERARY_PANEL_ID = "trip-itinerary-panel";

const panelWidth = "md:[--itinerary-width:clamp(18rem,28vw,27rem)]";

interface TripViewProps extends Itinerary {
  stays: Stay[];
  voting?: Voting;
  /** Shows on top until the trip has an activity or an idea. */
  emptyState?: ReactNode;
  /** `IDEAS_ID` shows the ideas. Null shows every day. */
  selectedDayId: string | null;
  onSelectDay: (dayId: string | null) => void;
  onActivityMove: (activityId: string, destination: ActivityDestination) => void;
  onIdeasPlan: (moves: ActivityMove[]) => void;
}

export function TripView({
  days,
  ideas,
  stays,
  voting,
  emptyState,
  selectedDayId,
  onSelectDay,
  onActivityMove,
  onIdeasPlan,
}: TripViewProps) {
  const t = useTranslations();
  const isEmpty = !ideas.length && days.every((day) => !day.activities.length);
  const start = isEmpty ? emptyState : null;
  const allDays = selectedDayId === null && days.length > 1;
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
          <DayNavigation
            days={days}
            ideaCount={ideas.length}
            selectedDayId={selectedDayId}
            onSelectDay={onSelectDay}
          />
          <ActivityDrag id="trip-itinerary" days={days} ideas={ideas} onActivityMove={onActivityMove}>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-2 scrollbar-thin [scrollbar-color:var(--border)_transparent]">
              {start}
              {allDays && !start && (
                <ExploreDialogTrigger
                  payload={{ dayId: IDEAS_ID }}
                  render={<Button variant="ghost" icon="Compass" />}
                  className="w-full">
                  {t("exploreAction")}
                </ExploreDialogTrigger>
              )}
              {selectedDayId === IDEAS_ID ? (
                <IdeasSection
                  days={days}
                  ideas={ideas}
                  single={!start}
                  voting={voting}
                  onActivityMove={onActivityMove}
                  onIdeasPlan={onIdeasPlan}
                />
              ) : (
                <ol aria-label={t("daysLabel")} className="space-y-3">
                  {days.map((day, index) =>
                    selectedDayId === null || day.id === selectedDayId ? (
                      <li key={day.id}>
                        <DaySection
                          day={day}
                          dayNumber={index + 1}
                          stays={stays}
                          showExplore={!start && !allDays}
                          single={!start && (days.length === 1 || day.id === selectedDayId)}
                        />
                      </li>
                    ) : null
                  )}
                </ol>
              )}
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
