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
import {
  ConfirmationDialog,
  createDialog,
  Dialog,
  DialogContent,
  DialogHeader,
} from "@/ui/components/dialog";
import { InputError, InputField, inputStyles, Label } from "@/ui/components/form";
import { Calendar, Check, ChevronDown, Trash2 } from "@/ui/components/icon";
import { Spinner } from "@/ui/components/loading";
import { Popover, PopoverContent, PopoverTriggerButton } from "@/ui/components/popover";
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
  useEffect(() => {
    if (activity) hadActivity.current = true;
    else if (!isNew && hadActivity.current) activityDialogHandle.close();
  }, [isNew, activity]);
  const onClose = () => activityDialogHandle.close();
  const t = useTranslations();
  const format = useFormatter();
  const [dayOpen, setDayOpen] = useState(false);
  const [draft, setDraft] = useState(() => createDraft(activity, isNew));
  const [placeSearchValue, setPlaceSearchValue] = useState("");
  const [saveError, setSaveError] = useState<"title" | "number" | "save" | null>(null);
  const [isSelectingPlace, setIsSelectingPlace] = useState(false);
  const placeRequest = useRef(0);
  const lastSubmitted = useRef(draft);
  const titleInputRef = useRef<HTMLInputElement>(null);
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
    if (!isNew) updateActivity(activity.id, patch);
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
  const handlePlaceSearchChange = async (value: string | AutocompletePlace) => {
    if (typeof value === "string") {
      cancelSelection();
      placeRequest.current += 1;
      setIsSelectingPlace(false);
      setPlaceSearchValue(value);
      return;
    }
    const request = ++placeRequest.current;
    const selectedPlace = getPlaceSelectionValues(value);
    const selectedDraft: ActivityDraft = {
      ...draft,
      ...selectedPlace,
      description: selectedPlace.description ?? draft.description,
      imageUrl: draft.imageUrl,
    };
    setPlaceSearchValue(value.name);
    setDraft(selectedDraft);
    setSaveError(null);
    setIsSelectingPlace(true);
    const place = await selectPlace(value);
    if (request !== placeRequest.current) return;
    setIsSelectingPlace(false);
    if (!place) return;
    const next: ActivityDraft = {
      ...selectedDraft,
      ...place,
      description: place.description ?? selectedDraft.description,
      address: place.address ?? selectedDraft.address,
      imageUrl: place.imageUrl ?? selectedDraft.imageUrl,
    };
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

  return (
    <DialogContent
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
        <Popover open={dayOpen} onOpenChange={setDayOpen}>
          <PopoverTriggerButton
            aria-label={`${t("changeDay")}: ${dayLabel}`}
            title={t("changeDay")}
            className="group text-muted-foreground hover:text-foreground hover:bg-interactive-hover focus-visible:ring-ring data-popup-open:text-foreground flex shrink-0 cursor-pointer items-center gap-2 rounded-md p-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-inset">
            <Calendar className="size-4" aria-hidden="true" />
            <span>{dayLabel}</span>
            <ChevronDown
              className="size-3.5 opacity-60 transition-transform duration-150 group-data-popup-open:rotate-180 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </PopoverTriggerButton>
          <PopoverContent align="start" sideOffset={8} className="w-36 p-1.5">
            <ul aria-label={t("changeDay")} className="flex max-h-72 flex-col gap-0.5">
              {days.map((day) => {
                const selected = day.id === currentDay?.id;
                return (
                  <li key={day.id}>
                    <button
                      type="button"
                      aria-current={selected ? "date" : undefined}
                      onClick={() => {
                        if (isNew) setDraftDay(day.id);
                        else moveActivity(activity.id, { toDayId: day.id });
                        setDayOpen(false);
                      }}
                      className={cn(
                        "focus-visible:outline-ring flex w-full cursor-pointer items-center gap-3 rounded-md px-1.5 py-2 text-start text-sm transition-colors focus-visible:outline-2",
                        selected
                          ? "bg-selection text-selection-foreground"
                          : "hover:bg-interactive-hover focus-visible:bg-interactive-hover"
                      )}>
                      <span className="min-w-0 flex-1 truncate">
                        {format.dateTime(new Date(day.id), {
                          weekday: "short",
                          day: "2-digit",
                          month: "short",
                          timeZone: "UTC",
                        })}
                      </span>
                      {selected ? <Check className="size-4 shrink-0" aria-hidden="true" /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </PopoverContent>
        </Popover>
      </DialogHeader>

      <div className="relative grid gap-5 p-4">
        <div data-testid="activity-search-row">
          <Label htmlFor="activity-place-search" className="sr-only">
            {t("searchActivityPlace")}
          </Label>
          <PlaceSearchInput
            id="activity-place-search"
            placeholder={t("searchActivityPlacePlaceholder")}
            value={placeSearchValue}
            onChange={handlePlaceSearchChange}
            latitude={destCoords?.lat}
            longitude={destCoords?.lng}
            source="search"
            name="placeSearch"
          />
          {isSelectingPlace ? (
            <output className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner className="size-4" />
              {t("loadingPlaceDetails")}
            </output>
          ) : null}
        </div>
        <div data-testid="activity-columns" className="@container grid gap-5">
          <section className="min-w-0">
            <h2 aria-label={draft.title}>
              <input
                id="title"
                ref={titleInputRef}
                data-testid="activity-title"
                name="title"
                aria-label={t("activityTitle")}
                value={draft.title}
                onChange={(event) => updateDraft({ title: event.target.value })}
                onBlur={() => !isNew && commit()}
                onFocus={(event) => event.currentTarget.select()}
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
                className="block min-w-0 w-full cursor-pointer truncate rounded-md bg-transparent p-1.5 -ml-1.5 text-lg font-semibold tracking-tight md:text-xl transition-colors hover:bg-interactive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring read-only:cursor-wait"
              />
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-5 @md:grid-cols-[minmax(0,1.65fr)_minmax(8rem,1fr)]">
              <div className="grid min-w-0 grid-cols-2 items-start gap-2">
                <InputField
                  id="start-time"
                  name="startTime"
                  label={t("startTime")}
                  type="time"
                  step={60}
                  value={draft.startTime}
                  onChange={(event) => {
                    const startTime = event.target.value;
                    updateDraft({ startTime, ...(!startTime ? { duration: "" } : {}) });
                  }}
                  onBlur={() => !isNew && commit()}
                  className="tabular-nums"
                />
                <div>
                  <InputField
                    id="end-time"
                    name="endTime"
                    label={t("endTime")}
                    type="time"
                    step={60}
                    value={endTime}
                    onChange={(event) =>
                      updateDraft({ duration: getActivityDuration(draft.startTime, event.target.value) })
                    }
                    onBlur={() => !isNew && commit()}
                    disabled={!draft.startTime}
                    aria-describedby={!draft.startTime ? "activity-end-time-hint" : undefined}
                    className="tabular-nums"
                  />
                  {!draft.startTime ? (
                    <p id="activity-end-time-hint" className="mt-1 text-xs text-muted-foreground">
                      {t("endTimeNeedsStart")}
                    </p>
                  ) : null}
                </div>
              </div>
              <div>
                <InputField
                  id="budget"
                  name="budget"
                  label={t("budgetLabel")}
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
                  className="tabular-nums"
                />
                {saveError === "number" ? (
                  <InputError id="activity-budget-error" message={t("activityNumberInvalid")} />
                ) : null}
              </div>
            </div>
          </section>

          <section>
            <Label htmlFor="activity-address">{t("activityAddress")}</Label>
            <PlaceSearchInput
              id="activity-address"
              value={draft.address}
              onChange={(value) => {
                if (typeof value === "string") {
                  updateDraft({ address: value, latitude: undefined, longitude: undefined });
                } else {
                  updateDraft({
                    address: value.name,
                    latitude: value.latitude,
                    longitude: value.longitude,
                  });
                }
              }}
              onBlur={() => !isNew && commit()}
              placeholder={t("searchAddress")}
              name="address"
              latitude={destCoords?.lat}
              longitude={destCoords?.lng}
              source="address"
            />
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
      </div>

      {saveError === "title" || saveError === "save" ? (
        <div className="px-4 pt-2">
          <InputError
            id="activity-save-error"
            message={t(saveError === "title" ? "activityTitleRequired" : "activitySaveFailed")}
          />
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
                data-testid="activity-delete-trigger"
                variant="ghost"
                className="px-2 text-muted-foreground">
                <Trash2 className="size-4" aria-hidden="true" />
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
