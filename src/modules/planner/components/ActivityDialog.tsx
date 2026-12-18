"use client";

import { useFormatter, useTranslations } from "next-intl";
import { memo, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";

import { createBlankActivity } from "@/features/activity/lib/placeholders";
import { getActivityDuration, getActivityEndTime } from "@/features/activity/lib/schedule";
import type { Activity } from "@/features/activity/types";
import { PlaceSearchInput } from "@/features/search/components/PlaceSearchInput";
import { getPlaceSelectionValues, usePlaceSelection } from "@/features/search/hooks/usePlaceSelection";
import type { AutocompletePlace } from "@/features/search/types";
import { Button } from "@/ui/components/button";
import { ArrowRight, Spinner } from "@/ui/components/display";
import { Input, InputError, inputStyles, Label, Select } from "@/ui/components/inputs";
import {
  ConfirmationDialog,
  createDialog,
  Dialog,
  DialogContent,
  DialogHeader,
} from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";

import type { usePlannerDocument } from "../hooks/usePlannerDocument";

type ActivityDialogPayload = { activityId: string } | { dayId: string };

export const { handle: activityDialogHandle, Trigger: ActivityDialogTrigger } =
  createDialog<ActivityDialogPayload>();

type ActivityDialogProps = Pick<
  ReturnType<typeof usePlannerDocument>,
  "days" | "createActivity" | "updateActivity" | "deleteActivity" | "moveActivity"
> & {
  destCoords?: { lat: number; lng: number } | null;
  /** Called with the day that an activity was added or moved to. */
  onActivityDay?: (dayId: string) => void;
};
type CloseGuard = (isEscape: boolean) => boolean;

type ActivityDraft = Pick<Activity, "title" | "latitude" | "longitude" | "placeId"> & {
  description: string;
  address: string;
  imageUrl: string;
  startTime: string;
  duration: string;
  budget: string;
};

function createDraft(activity: Activity | null, isNew: boolean): ActivityDraft {
  return {
    title: activity?.title ?? "",
    latitude: activity?.latitude,
    longitude: activity?.longitude,
    placeId: activity?.placeId,
    description: activity?.description ?? "",
    address: activity?.address ?? "",
    imageUrl: activity?.imageUrl ?? "",
    startTime: activity?.startTime ?? "",
    duration: !isNew && activity?.duration != null && activity.duration > 0 ? String(activity.duration) : "",
    budget: !isNew && activity?.budget != null ? String(activity.budget) : "",
  };
}

export const ActivityDialog = memo(function ActivityDialog(props: ActivityDialogProps) {
  const [open, setOpen] = useState(false);
  const guard = useRef<CloseGuard>(null);
  return (
    <Dialog
      handle={activityDialogHandle}
      open={open}
      onOpenChange={(next, details) => {
        if (
          !next &&
          details.reason !== "imperative-action" &&
          guard.current?.(details.reason === "escape-key") === false
        ) {
          details.cancel();
          return;
        }
        setOpen(next);
      }}>
      {({ payload }) =>
        open && payload ? (
          <ActivityEditor
            key={"dayId" in payload ? `new:${payload.dayId}` : payload.activityId}
            {...props}
            payload={payload}
            guard={guard}
          />
        ) : null
      }
    </Dialog>
  );
});

function ActivityEditor({
  days,
  destCoords,
  createActivity,
  updateActivity,
  deleteActivity,
  moveActivity,
  onActivityDay,
  payload,
  guard,
}: ActivityDialogProps & {
  payload: Parameters<typeof activityDialogHandle.openWithPayload>[0];
  guard: Ref<CloseGuard>;
}) {
  const isNew = "dayId" in payload;
  const [blank] = useState(() => (isNew ? createBlankActivity() : null));
  const [draftDay, setDraftDay] = useState(isNew ? payload.dayId : "");
  const currentDay = isNew
    ? days.find((day) => day.id === draftDay)
    : days.find((day) => day.activities.some((item) => item.id === payload.activityId));
  const activity = isNew
    ? blank
    : (currentDay?.activities.find((item) => item.id === payload.activityId) ?? null);
  const hadActivity = useRef(false);
  // biome-ignore lint/plugin/no-use-effect: closes the dialog when someone else deletes the activity.
  useEffect(() => {
    if (activity) hadActivity.current = true;
    else if (!isNew && hadActivity.current) activityDialogHandle.close();
  }, [isNew, activity]);
  const onClose = () => activityDialogHandle.close();
  const t = useTranslations();
  const format = useFormatter();
  const [draft, setDraft] = useState(() => createDraft(activity, isNew));
  const [saveError, setSaveError] = useState<"title" | "number" | "save" | null>(null);
  const [isSelectingPlace, setIsSelectingPlace] = useState(false);
  const placeRequest = useRef(0);
  // Text a place filled in. Anything else in those fields was written by the traveler and is kept.
  const placeText = useRef({ title: "", description: "" });
  const lastSubmitted = useRef(draft);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const { selectPlace, cancelSelection } = usePlaceSelection();

  const endTime = getActivityEndTime(draft.startTime, draft.duration);
  const updateDraft = (patch: Partial<ActivityDraft>) => {
    cancelSelection();
    placeRequest.current += 1;
    setIsSelectingPlace(false);
    setSaveError(null);
    setDraft((previous) => ({ ...previous, ...patch }));
  };

  // Submission updates the optimistic document; collaboration owns persistence.
  const commit = (next = draft) => {
    const values = { ...next, title: next.title.trim(), address: next.address.trim() };
    setDraft(values);
    if (!values.title) {
      setSaveError("title");
      return false;
    }
    if (
      [values.duration, values.budget].some((value) => !Number.isFinite(Number(value)) || Number(value) < 0)
    ) {
      setSaveError("number");
      return false;
    }
    setSaveError(null);
    if (JSON.stringify(values) === JSON.stringify(lastSubmitted.current)) return true;
    const patch: Partial<Activity> = Object.fromEntries(
      Object.entries(values)
        .filter(([key, value]) => value !== lastSubmitted.current[key as keyof ActivityDraft])
        .map(([key, value]) => [key, key === "duration" || key === "budget" ? Number(value) : value])
    );
    if (!activity) return false;
    if (isNew && !createActivity(draftDay, { ...activity, ...patch })) {
      setSaveError("save");
      return false;
    }
    if (isNew) onActivityDay?.(draftDay);
    else updateActivity(activity.id, patch);
    lastSubmitted.current = values;
    return true;
  };
  const commitAndClose = () => {
    cancelSelection();
    if (commit()) onClose();
    else if (!draft.title.trim()) titleInputRef.current?.focus();
  };
  const revert = () => {
    cancelSelection();
    placeRequest.current += 1;
    setIsSelectingPlace(false);
    setSaveError(null);
    setDraft(lastSubmitted.current);
  };
  const handlePlaceChange = async (value: string | AutocompletePlace) => {
    if (typeof value === "string") {
      updateDraft({ address: value, latitude: undefined, longitude: undefined, placeId: undefined });
      return;
    }
    const request = ++placeRequest.current;
    const keepsTitle = draft.title.trim() !== "" && draft.title !== placeText.current.title;
    const keepsNotes = draft.description.trim() !== "" && draft.description !== placeText.current.description;
    const withPlace = (place: ReturnType<typeof getPlaceSelectionValues>): ActivityDraft => {
      const description = place.description ?? "";
      placeText.current = { title: place.title, description };
      return {
        ...draft,
        ...place,
        title: keepsTitle ? draft.title : place.title,
        description: keepsNotes ? draft.description : description,
        imageUrl: place.imageUrl ?? draft.imageUrl,
      };
    };
    setDraft(withPlace(getPlaceSelectionValues(value)));
    setSaveError(null);
    setIsSelectingPlace(true);
    const place = await selectPlace(value);
    if (request !== placeRequest.current) return;
    setIsSelectingPlace(false);
    if (!place) return;
    const next = withPlace(place);
    if (isNew) setDraft(next);
    else commit(next);
  };

  useImperativeHandle(guard, () => (isEscape) => {
    cancelSelection();
    if (isNew) return true;
    if (isEscape) {
      if (JSON.stringify(draft) === JSON.stringify(lastSubmitted.current)) return true;
      revert();
      return false;
    }
    const valid = commit();
    if (!valid && !draft.title.trim()) titleInputRef.current?.focus();
    return valid;
  });
  if (!activity) return null;

  const dayLabel = currentDay
    ? format.dateTime(new Date(currentDay.id), {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: "UTC",
      })
    : t("changeDay");
  const dayOptions = days.map((day) => ({
    value: day.id,
    label: format.dateTime(new Date(day.id), {
      weekday: "short",
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    }),
  }));

  return (
    <DialogContent
      ref={contentRef}
      initialFocus={isNew ? titleInputRef : contentRef}
      className="scrollbar-thin [scrollbar-color:var(--border)_transparent] flex w-[calc(100%-2rem)] max-w-xl flex-col max-md:w-[calc(100%-1rem)]"
      onKeyDown={(event) => {
        if (event.defaultPrevented || event.nativeEvent.isComposing || event.key !== "Enter") return;
        const target = event.target;
        if (
          (target instanceof HTMLInputElement && target.type !== "file") ||
          (target instanceof HTMLTextAreaElement && (event.ctrlKey || event.metaKey))
        ) {
          event.preventDefault();
          commitAndClose();
        }
      }}>
      <DialogHeader
        title={t(isNew ? "addActivity" : "editActivity")}
        description={t(isNew ? "newActivityDescription" : "editActivityDescription")}
        titleVisuallyHidden>
        <input
          id="title"
          ref={titleInputRef}
          data-testid="activity-title"
          name="title"
          aria-label={t("activityTitle")}
          value={draft.title}
          onChange={(event) => updateDraft({ title: event.target.value })}
          onBlur={() => !isNew && commit()}
          onKeyDown={(event) => {
            if (isNew || event.nativeEvent.isComposing) return;
            if (event.key === "Enter") {
              event.preventDefault();
              event.stopPropagation();
              if (isSelectingPlace) commitAndClose();
              else commit();
            }
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              setSaveError(null);
              setDraft((previous) => ({ ...previous, title: lastSubmitted.current.title }));
            }
          }}
          placeholder={t("activityTitle")}
          required
          aria-invalid={saveError === "title" || undefined}
          aria-describedby={saveError === "title" ? "activity-save-error" : undefined}
          className="heading-compact block min-w-0 flex-1 cursor-pointer truncate rounded-md bg-transparent p-1.5 -ml-1.5 transition-colors hover:bg-interactive-hover focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-ring read-only:cursor-wait"
        />
      </DialogHeader>

      {saveError === "title" ? (
        <div className="px-4 sm:px-5">
          <InputError id="activity-save-error" message={t("activityTitleRequired")} />
        </div>
      ) : null}

      <div className="@container grid gap-5 px-4 pt-2 pb-4 sm:px-5">
        <section>
          <Label htmlFor="activity-place">{t("activityWhere")}</Label>
          <PlaceSearchInput
            id="activity-place"
            name="place"
            placeholder={t("activityWherePlaceholder")}
            value={draft.address}
            onChange={handlePlaceChange}
            onBlur={() => !isNew && !isSelectingPlace && commit()}
            latitude={destCoords?.lat}
            longitude={destCoords?.lng}
            source="search"
          />
          {isSelectingPlace ? (
            <output className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner className="size-4" />
              {t("loadingPlaceDetails")}
            </output>
          ) : null}
        </section>

        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm/5 font-medium text-foreground">{t("activityWhen")}</legend>
          <div className="rounded-md border border-border bg-input-background @md:flex">
            <Select
              options={dayOptions}
              value={currentDay?.id ?? ""}
              onValueChange={(dayId) => {
                if (dayId === null) return;
                if (isNew) setDraftDay(dayId);
                else {
                  moveActivity(activity.id, { toDayId: dayId });
                  onActivityDay?.(dayId);
                }
              }}
              aria-label={`${t("changeDay")}: ${dayLabel}`}
              className="border-transparent bg-transparent @md:w-auto @md:flex-1"
              positionerProps={{ align: "start", sideOffset: 8 }}
            />
            <div className="flex items-center border-t border-border @md:border-t-0 @md:border-s">
              <Input
                id="start-time"
                name="startTime"
                aria-label={t("startTime")}
                type="time"
                step={60}
                value={draft.startTime}
                onChange={(event) => {
                  const startTime = event.target.value;
                  updateDraft({ startTime, ...(!startTime ? { duration: "" } : {}) });
                }}
                onBlur={() => !isNew && commit()}
                className="w-auto border-transparent bg-transparent tabular-nums"
              />
              {draft.startTime ? (
                <>
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <Input
                    id="end-time"
                    name="endTime"
                    aria-label={t("endTime")}
                    type="time"
                    step={60}
                    value={endTime}
                    onChange={(event) =>
                      updateDraft({ duration: getActivityDuration(draft.startTime, event.target.value) })
                    }
                    onBlur={() => !isNew && commit()}
                    className="w-auto border-transparent bg-transparent tabular-nums"
                  />
                </>
              ) : null}
            </div>
          </div>
        </fieldset>

        <section>
          <Label htmlFor="budget">{t("budgetLabel")}</Label>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 inset-s-2 flex items-center text-muted-foreground">
              $
            </span>
            <Input
              id="budget"
              name="budget"
              type="number"
              value={draft.budget}
              onChange={(event) => updateDraft({ budget: event.target.value })}
              onBlur={() => !isNew && commit()}
              aria-label={t("budgetAmount")}
              aria-invalid={saveError === "number" || undefined}
              aria-describedby={saveError === "number" ? "activity-budget-error" : undefined}
              min={0}
              step="any"
              inputMode="decimal"
              className="ps-6 tabular-nums"
            />
          </div>
          {saveError === "number" ? (
            <InputError id="activity-budget-error" message={t("activityNumberInvalid")} />
          ) : null}
        </section>

        <section>
          <Label htmlFor="activity-notes">{t("activityNotes")}</Label>
          <textarea
            id="activity-notes"
            data-testid="activity-notes"
            name="notes"
            value={draft.description}
            onChange={(event) => updateDraft({ description: event.target.value })}
            onBlur={() => !isNew && commit()}
            placeholder={t("addNotesPlaceholder")}
            rows={3}
            className={cn(inputStyles(), "min-h-20 resize-y py-2")}
          />
        </section>
      </div>

      {saveError === "save" ? (
        <div className="px-4 pt-2">
          <InputError id="activity-save-error" message={t("activitySaveFailed")} />
        </div>
      ) : null}
      <div className="flex shrink-0 items-center gap-2 p-4">
        {!isNew ? (
          <ConfirmationDialog
            title={t("delete")}
            description={t("deleteActivityConfirm")}
            confirmLabel={t("deleteAction")}
            cancelLabel={t("cancel")}
            closeLabel={t("close")}
            errorMessage={t("activitySaveFailed")}
            onConfirm={() => deleteActivity(activity.id)}
            trigger={
              <Button
                icon="Trash2"
                data-testid="activity-delete-trigger"
                variant="ghost"
                className="text-muted-foreground">
                {t("deleteActivity")}
              </Button>
            }
          />
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              revert();
              onClose();
            }}>
            {t("cancel")}
          </Button>
          <Button type="button" data-testid="activity-submit" onClick={commitAndClose}>
            {t(isNew ? "addActivity" : "done")}
          </Button>
        </div>
      </div>
    </DialogContent>
  );
}
