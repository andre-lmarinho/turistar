"use client";

import { useTranslations } from "next-intl";

import { IDEAS_ID, type Itinerary } from "@/features/activity/types";
import type { ActivityDestination } from "@/features/events/lib/planOperations";
import { Lightbulb } from "@/ui/components/display";
import { Select } from "@/ui/components/inputs";
import { toast } from "@/ui/components/overlays";

import { useGroupOptions } from "../hooks/useGroupOptions";
import { ActivityList } from "./ActivityDrag";
import { PlanSection } from "./DaySection";

type IdeasSectionProps = Itinerary & {
  /** The only list in view, so adding to it is the main action. */
  single?: boolean;
  onActivityMove: (activityId: string, destination: ActivityDestination) => void;
};

/** Activities that wait for a day. */
export function IdeasSection({ days, ideas, single, onActivityMove }: IdeasSectionProps) {
  const t = useTranslations();
  const dayOptions = useGroupOptions(days).filter(({ value }) => value !== IDEAS_ID);

  return (
    <PlanSection badge={<Lightbulb aria-hidden="true" className="size-4" />} title={t("ideas")}>
      {!ideas.length && (
        <p className="px-3 pt-3 text-sm text-pretty text-muted-foreground">{t("ideasHint")}</p>
      )}
      <ActivityList
        group={{ id: IDEAS_ID, activities: ideas }}
        single={single}
        renderAction={({ id, title }) => (
          // It lines up with the title. Without the handler, a press on it would start to drag the card.
          <div className="-mt-2 mb-1 ms-13.5 basis-full" onPointerDown={(event) => event.stopPropagation()}>
            <Select
              aria-label={t("chooseDayFor", { title })}
              placeholder={t("chooseDay")}
              options={dayOptions}
              value={null}
              onValueChange={(dayId) => {
                if (dayId === null) return;
                onActivityMove(id, { toDayId: dayId });
                const day = dayOptions.find(({ value }) => value === dayId)?.label ?? "";
                toast.info(t("ideaPlanned", { title, day }));
              }}
              className="w-auto border-transparent bg-transparent px-2 text-sm font-medium hover:bg-interactive-hover"
              positionerProps={{ align: "start", sideOffset: 8 }}
            />
          </div>
        )}
      />
    </PlanSection>
  );
}
