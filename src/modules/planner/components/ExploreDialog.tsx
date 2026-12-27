"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { activityGroups } from "@/features/activity/lib/dayOperations";
import type { Activity } from "@/features/activity/types";
import { PlacePhoto } from "@/features/search/components/PlacePhoto";
import { PlaceSummary } from "@/features/search/components/PlaceSearchInput";
import { useHighlights } from "@/features/search/hooks/useHighlights";
import { loadPlaceValues } from "@/features/search/lib/placeValues";
import type { AutocompletePlace, HighlightGroup } from "@/features/search/types";
import type { Coordinates } from "@/lib/coordinates";
import { Button, toggleStyles } from "@/ui/components/button";
import { Check, ExternalLink, Spinner } from "@/ui/components/display";
import { InputError, Select } from "@/ui/components/inputs";
import { createDialog, Dialog, DialogContent, DialogHeader, toast } from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";
import { useGroupOptions } from "../hooks/useGroupOptions";
import type { usePlannerDocument } from "../hooks/usePlannerDocument";
import { placeUrl } from "../lib/directions";
import { activityDialogHandle } from "./ActivityDialog";

const { handle: exploreDialogHandle, Trigger: ExploreDialogTrigger } = createDialog<{ dayId: string }>();

export { ExploreDialogTrigger };

const GROUPS = [
  { group: "see", labelKey: "exploreSee" },
  { group: "eat", labelKey: "exploreEat" },
  { group: "do", labelKey: "exploreDo" },
] as const satisfies { group: HighlightGroup; labelKey: string }[];

type ExploreDialogProps = Pick<
  ReturnType<typeof usePlannerDocument>,
  "days" | "ideas" | "createActivity" | "deleteActivity"
> & {
  destination: string;
  destCoords: Coordinates | null;
  /** Called with the day, or `IDEAS_ID`, that a place was added to. */
  onActivityDay: (dayId: string) => void;
};

/** Suggests places of the destination, and adds them to the ideas or a day with one tap. */
export function ExploreDialog(props: ExploreDialogProps) {
  return (
    <Dialog handle={exploreDialogHandle}>
      {({ payload }) => (
        // The content unmounts on close, so each visit starts on the day that it was opened from.
        <DialogContent className="flex h-[min(46rem,calc(100dvh-2rem))] max-w-xl flex-col overflow-hidden max-md:w-[calc(100%-1rem)]">
          {payload && <Explore {...props} initialDayId={payload.dayId} />}
        </DialogContent>
      )}
    </Dialog>
  );
}

function Explore({
  days,
  ideas,
  destination,
  destCoords,
  createActivity,
  deleteActivity,
  onActivityDay,
  initialDayId,
}: ExploreDialogProps & { initialDayId: string }) {
  const t = useTranslations();
  const groupOptions = useGroupOptions(days);
  const { data, isLoading, isFetching, isError, refetch } = useHighlights(destCoords);
  const [dayId, setDayId] = useState(initialDayId);
  const [chosenGroup, setChosenGroup] = useState<HighlightGroup>();
  // Only what this visit added can go away with one tap. Anything else may have notes or a cost by now.
  const [addedIds, setAddedIds] = useState<string[]>([]);

  const groups = GROUPS.filter(({ group }) => data?.[group].length);
  const group = chosenGroup ?? groups[0]?.group;
  const places = (group && data?.[group]) ?? [];
  // A column of equal pins would say nothing.
  const hasPhotos = places.some(({ imageUrl }) => imageUrl);
  const isEmpty = !isLoading && !places.length;

  const inTrip = (place: AutocompletePlace) => {
    for (const group of activityGroups({ days, ideas })) {
      const activity = group.activities.find((candidate) => isAtPlace(candidate, place));
      if (!activity) continue;
      const dayNumber = days.findIndex(({ id }) => id === group.id) + 1;
      return { activity, day: dayNumber ? `${t("day")} ${dayNumber}` : t("ideas") };
    }
  };
  const add = async (place: AutocompletePlace) => {
    const id = crypto.randomUUID();
    if (!createActivity(dayId, { id, ...(await loadPlaceValues(place)) })) {
      toast.error(t("activitySaveFailed"));
      return;
    }
    setAddedIds((ids) => [...ids, id]);
    onActivityDay(dayId);
  };

  return (
    <>
      <DialogHeader title={t("exploreTitle", { destination })} description={t("exploreDescription")} />
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 pb-3 sm:px-5">
        {groups.length > 0 && (
          <fieldset aria-label={t("exploreFilter")} className="flex gap-1">
            {groups.map(({ group: option, labelKey }) => (
              <Button
                key={option}
                variant="ghost"
                aria-pressed={option === group}
                onClick={() => setChosenGroup(option)}
                className={cn(toggleStyles, "px-3 text-muted-foreground")}>
                {t(labelKey)}
              </Button>
            ))}
          </fieldset>
        )}
        {!isEmpty && (
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="text-muted-foreground">
              {t("exploreAddTo")}
            </span>
            <Select
              aria-label={t("exploreAddTo")}
              options={groupOptions}
              value={dayId}
              onValueChange={(next) => next && setDayId(next)}
              className="w-auto"
              positionerProps={{ align: "end", sideOffset: 8 }}
            />
          </div>
        )}
      </div>

      {/* The key brings each group back to its top. */}
      <div
        key={group}
        className="min-h-0 flex-1 overflow-y-auto scrollbar-thin [scrollbar-color:var(--border)_transparent]">
        {isLoading ? (
          <output className="flex items-center justify-center gap-2 p-8 text-muted-foreground">
            <Spinner className="size-4" />
            {t("exploreLoading")}
          </output>
        ) : null}
        {isError ? (
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
            <InputError message={t("exploreFailed")} />
            <Button variant="ghost" loading={isFetching} onClick={() => void refetch()}>
              {t("retry")}
            </Button>
          </div>
        ) : null}
        {isEmpty && !isError ? (
          <p className="px-4 py-8 text-center text-pretty text-muted-foreground sm:px-5">
            {t("exploreEmpty")}
          </p>
        ) : null}
        <ul className="divide-y">
          {places.map((place) => {
            const added = inTrip(place);
            return (
              <ExploreRow
                key={`${place.name}:${place.latitude}:${place.longitude}`}
                place={place}
                showPhoto={hasPhotos}
                href={placeUrl(place.name, destination)}
                addedTo={added?.day}
                onAdd={() => add(place)}
                onRemove={
                  added && addedIds.includes(added.activity.id)
                    ? () => deleteActivity(added.activity.id)
                    : undefined
                }
              />
            );
          })}
        </ul>
      </div>

      <div className="shrink-0 border-t p-3 sm:px-4">
        <Button
          icon="Search"
          variant={isEmpty ? "primary" : "ghost"}
          onClick={() => {
            exploreDialogHandle.close();
            activityDialogHandle.openWithPayload({ dayId });
          }}>
          {t("exploreSearch")}
        </Button>
      </div>
    </>
  );
}

type ExploreRowProps = {
  place: AutocompletePlace;
  showPhoto: boolean;
  /** Shows what other travelers say about the place. */
  href: string;
  /** The day that has the place, or the ideas. */
  addedTo?: string;
  onAdd: () => Promise<void>;
  onRemove?: () => void;
};

function ExploreRow({ place, showPhoto, href, addedTo, onAdd, onRemove }: ExploreRowProps) {
  const t = useTranslations();
  const [adding, setAdding] = useState(false);

  return (
    <li className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
      {showPhoto && <PlacePhoto src={place.imageUrl} className="size-14" />}
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("exploreOpenMaps", { place: place.name })}
        className="group flex min-w-0 flex-1 flex-col gap-0.5 rounded-sm focus-visible:outline-1 focus-visible:outline-ring">
        <span className="line-clamp-2 font-medium group-hover:underline">
          {place.name}
          <ExternalLink aria-hidden="true" className="ms-1.5 inline size-3 text-muted-foreground" />
        </span>
        <PlaceSummary place={place} />
      </a>
      {/* Room for the day, so the rows keep their height after a tap. */}
      <div className="flex min-w-20 shrink-0 justify-end">
        {addedTo && !onRemove ? (
          <span className="flex min-h-8.5 items-center gap-2 px-2 font-medium text-muted-foreground">
            <Check aria-hidden="true" className="size-4" />
            {addedTo}
          </span>
        ) : (
          <Button
            icon={addedTo ? "Check" : "Plus"}
            variant={addedTo ? "ghost" : "accent"}
            className={cn(!addedTo && "border-border")}
            loading={adding}
            aria-label={
              addedTo
                ? t("exploreRemove", { place: place.name, day: addedTo })
                : t("exploreAdd", { place: place.name })
            }
            onClick={async () => {
              if (adding) return;
              if (onRemove) return onRemove();
              setAdding(true);
              await onAdd();
              setAdding(false);
            }}>
            {addedTo}
          </Button>
        )}
      </div>
    </li>
  );
}

/** A name is not enough: a town has two churches of São Francisco, and people rename activities. */
const isAtPlace = (activity: Activity, place: AutocompletePlace) =>
  activity.latitude === place.latitude && activity.longitude === place.longitude;
