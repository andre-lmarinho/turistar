"use client";

import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import { memo, useId, useRef, useState } from "react";

import { ACTIVITY_COLORS } from "@/features/activity/constants";
import { useActivityColors } from "@/features/activity/hooks/useActivityColors";
import type { Activity, DayPlan } from "@/features/activity/types";
import { PlaceSearchInput } from "@/features/search/components/PlaceSearchInput";
import { getPlaceSelectionValues, usePlaceSelection } from "@/features/search/hooks/usePlaceSelection";
import type { AutocompletePlace } from "@/features/search/types";
import { Button } from "@/ui/components/button";
import { Dialog, DialogContent, DialogHeader } from "@/ui/components/dialog";
import { ConfirmationDialog } from "@/ui/components/dialog/ConfirmationDialog";
import { AlignLeft, ChevronDown, DollarSign, Hourglass, MapPin, Palette, Trash2 } from "@/ui/components/icon";
import { Spinner } from "@/ui/components/loading/Spinner";
import { Popover, PopoverContent, PopoverTriggerButton } from "@/ui/components/popover";
import { Tooltip } from "@/ui/components/tooltip/Tooltip";

interface EditorDialogProps {
  isNew?: boolean;
  activity: (Activity & { dayId: string }) | null;
  days: DayPlan[];
  onSave: (values: Partial<Activity>) => boolean;
  onDelete?: () => void;
  onClose: () => void;
  onDayChange?: (dayId: string) => void;
  onPositionChange?: (index: number) => void;
  destCoords?: { lat: number; lng: number } | null;
  isDemo?: boolean;
}

type ActivityDraft = Pick<Activity, "title" | "color" | "latitude" | "longitude"> & {
  description: string;
  address: string;
  imageUrl: string;
  duration: string;
  budget: string;
};

function createDraft(activity: Activity | null): ActivityDraft {
  return {
    title: activity?.title ?? "",
    color: activity?.color ?? "",
    latitude: activity?.latitude,
    longitude: activity?.longitude,
    description: activity?.description ?? "",
    address: activity?.address ?? "",
    imageUrl: activity?.imageUrl ?? "",
    duration: activity?.duration != null ? String(activity.duration) : "",
    budget: activity?.budget != null ? String(activity.budget) : "",
  };
}

const MAX_FILE_SIZE = 1 * 1024 * 1024; // 1MB

export const ActivityDialog = memo(function ActivityDialog({
  activity,
  isNew = false,
  days,
  onSave,
  onDelete,
  onClose,
  onDayChange,
  onPositionChange,
  destCoords,
  isDemo,
}: EditorDialogProps) {
  const t = useTranslations();
  const format = useFormatter();
  const uploadInputId = useId();
  const [activePopup, setActivePopup] = useState<"color" | "day" | null>(null);
  const [draft, setDraft] = useState(() => createDraft(activity));
  const [saveError, setSaveError] = useState<"title" | "number" | "save" | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isSelectingPlace, setIsSelectingPlace] = useState(false);
  const placeRequest = useRef(0);
  const lastSubmitted = useRef(draft);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const { selectPlace, cancelSelection } = usePlaceSelection();
  const { bg } = useActivityColors(draft.color);
  const currentDay = days.find((d) => d.id === activity?.dayId);
  const currentIndex = currentDay?.activities.findIndex((a) => a.id === activity?.id) ?? -1;
  const dayPositions = currentDay ? currentDay.activities.map((_, i) => i) : [];
  const closePopovers = () => setActivePopup(null);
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
    if (!onSave(patch)) {
      setSaveError("save");
      return false;
    }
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
  const handleColorSelect = (color: string) => {
    cancelSelection();
    if (isNew) updateDraft({ color });
    else commit({ ...draft, color });
    closePopovers();
  };
  const handleRemoveImage = () => {
    cancelSelection();
    if (isNew) updateDraft({ imageUrl: "" });
    else commit({ ...draft, imageUrl: "" });
  };
  const handleUploadImage = (file: File) => {
    if (isDemo) return;
    setImageError(null);
    if (file.size > MAX_FILE_SIZE) {
      setImageError(t("imageTooLarge"));
      return;
    }
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setImageError(t("imageTypeUnsupported"));
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") updateDraft({ imageUrl: reader.result });
    };
    reader.onerror = () => setImageError(t("imageUploadFailed"));
    reader.readAsDataURL(file);
  };
  const handleTitleChange = async (value: string | AutocompletePlace) => {
    if (typeof value === "string") {
      updateDraft({ title: value });
      return;
    }
    const request = ++placeRequest.current;
    const selectedPlace = getPlaceSelectionValues(value);
    const selectedDraft = {
      ...draft,
      ...selectedPlace,
      description: selectedPlace.description ?? "",
      imageUrl: draft.imageUrl,
    };
    setDraft(selectedDraft);
    setSaveError(null);
    setIsSelectingPlace(true);
    const place = await selectPlace(value);
    if (request !== placeRequest.current) return;
    setIsSelectingPlace(false);
    if (!place) return;
    const next = {
      ...selectedDraft,
      ...place,
      description: place.description ?? "",
      address: place.address ?? "",
      imageUrl: place.imageUrl ?? selectedDraft.imageUrl,
    };
    if (isNew) setDraft(next);
    else commit(next);
  };

  if (!activity) return null;

  return (
    <Dialog
      open={Boolean(activity)}
      onOpenChange={(open, details) => {
        if (open) return;
        if (isNew) {
          cancelSelection();
          onClose();
          return;
        }
        if (details.reason === "escape-key") {
          if (JSON.stringify(draft) !== JSON.stringify(lastSubmitted.current)) revert();
          else onClose();
          return;
        }
        commitAndClose();
      }}>
      <DialogContent
        className="flex w-[calc(100%-2rem)] max-w-xl flex-col rounded-2xl bg-card"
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
        />

        <div className={`relative shrink-0 border-b bg-muted/50 ${draft.imageUrl ? "h-32" : ""}`}>
          {draft.imageUrl && (
            <Image
              src={draft.imageUrl}
              alt={draft.title}
              className="absolute inset-0 size-full object-cover"
              width={400}
              height={200}
            />
          )}
          {draft.imageUrl && (
            <Button
              variant="ghost"
              className="absolute right-3 bottom-2 z-20 border bg-background py-1 text-xs"
              onClick={handleRemoveImage}>
              {t("removePhoto")}
            </Button>
          )}

          <div className="relative z-10 flex items-center justify-between px-5 py-2">
            <div className="flex items-center gap-2">
              <Popover
                open={activePopup === "day"}
                onOpenChange={(open) => setActivePopup(open ? "day" : null)}>
                <PopoverTriggerButton className="border-border bg-background text-foreground hover:bg-interactive-hover inline-flex cursor-pointer items-center gap-1 rounded-md border px-3 py-1 text-xs font-medium transition-colors">
                  {currentDay
                    ? format.dateTime(new Date(currentDay.id), {
                        weekday: "short",
                        day: "2-digit",
                        month: "short",
                        timeZone: "UTC",
                      })
                    : t("changeDay")}
                  <ChevronDown className="size-4" aria-hidden="true" />
                </PopoverTriggerButton>
                <PopoverContent
                  title={t("changeDay")}
                  side="bottom"
                  align="start"
                  sideOffset={8}
                  className="w-72 p-0">
                  <div className="flex gap-2 p-4">
                    <div className="min-w-0 flex-1">
                      <label htmlFor="day-select" className="text-xs font-bold">
                        {t("day")}
                      </label>
                      <select
                        id="day-select"
                        value={activity.dayId}
                        onChange={(e) => {
                          onDayChange?.(e.target.value);
                          closePopovers();
                        }}
                        className="border-input bg-background text-foreground mt-1 w-full rounded border px-2 py-1 text-sm">
                        {days.map((day) => (
                          <option key={day.id} value={day.id}>
                            {format.dateTime(new Date(day.id), {
                              weekday: "short",
                              day: "2-digit",
                              month: "short",
                              timeZone: "UTC",
                            })}
                          </option>
                        ))}
                      </select>
                    </div>
                    {!isNew && (
                      <div className="w-[30%]">
                        <label htmlFor="position-select" className="text-xs font-bold">
                          {t("position")}
                        </label>
                        <select
                          id="position-select"
                          value={Math.max(currentIndex, 0)}
                          onChange={(e) => onPositionChange?.(Number(e.target.value))}
                          className="border-input bg-background text-foreground mt-1 w-full rounded border px-2 py-1 text-sm">
                          {dayPositions.map((pos) => (
                            <option key={pos} value={pos}>
                              {pos + 1}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            <div className="flex items-center gap-2">
              {onDelete && !isNew && (
                <ConfirmationDialog
                  title={t("delete")}
                  description={t("deleteActivityConfirm")}
                  confirmLabel={t("deleteAction")}
                  cancelLabel={t("cancel")}
                  closeLabel={t("close")}
                  errorMessage={t("activitySaveFailed")}
                  onConfirm={onDelete}
                  trigger={
                    <Button
                      variant="ghost"
                      aria-label={t("delete")}
                      className="size-11 rounded-full bg-background p-0 md:size-9">
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  }
                />
              )}

              <Popover
                open={activePopup === "color"}
                onOpenChange={(open) => setActivePopup(open ? "color" : null)}>
                <Tooltip content={t("cardColor")}>
                  <PopoverTriggerButton
                    style={bg.startsWith("#") ? { backgroundColor: bg } : undefined}
                    className={`inline-flex size-11 cursor-pointer items-center justify-center rounded-full border md:size-9 ${bg.startsWith("#") ? "" : bg}`}>
                    <Palette className="size-4" aria-hidden="true" />
                    <span className="sr-only">{t("cardColorSr")}</span>
                  </PopoverTriggerButton>
                </Tooltip>
                <PopoverContent
                  title={t("cardBackground")}
                  side="bottom"
                  align="end"
                  sideOffset={8}
                  className="w-76 p-0">
                  <div className="space-y-3 p-4">
                    {draft.imageUrl && (
                      <Button
                        variant="ghost"
                        className="border-border hover:bg-interactive-hover border"
                        onClick={handleRemoveImage}>
                        {t("removePhoto")}
                      </Button>
                    )}

                    <div>
                      <span className="text-xs font-bold">{t("colors")}</span>
                      <div className="mt-2 flex flex-wrap justify-between gap-2">
                        {ACTIVITY_COLORS.map((color) => (
                          <Tooltip key={color.bg} content={t(color.name)}>
                            <button
                              onClick={() => handleColorSelect(color.bg)}
                              className={`h-10 w-[31%] rounded border-2 ${
                                color.bg.startsWith("#") ? "" : color.bg
                              } ${draft.color === color.bg ? "ring-primary ring-2" : "border-background"}`}
                              style={color.bg.startsWith("#") ? { backgroundColor: color.bg } : undefined}
                              aria-label={t(color.name)}
                              aria-pressed={draft.color === color.bg}
                              type="button"
                            />
                          </Tooltip>
                        ))}
                      </div>
                    </div>
                    <hr />
                    {!isDemo && (
                      <div>
                        <label
                          htmlFor={uploadInputId}
                          className="border-border bg-background text-foreground hover:bg-interactive-hover inline-flex cursor-pointer items-center justify-center rounded-md border px-3 py-2 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-ring">
                          {t("uploadImage")}
                        </label>
                        <input
                          id={uploadInputId}
                          name={uploadInputId}
                          type="file"
                          accept="image/png,image/jpeg"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              handleUploadImage(file);
                              e.target.value = "";
                            }
                          }}
                          className="sr-only"
                        />
                        {imageError ? (
                          <p role="alert" className="text-destructive-text mt-2 text-sm">
                            {imageError}
                          </p>
                        ) : null}
                      </div>
                    )}
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>

        <div className="grid gap-5 p-5 sm:px-6">
          <div className="grid gap-2">
            <label htmlFor="title" className="text-sm font-medium">
              {t("activityTitle")}
            </label>
            <PlaceSearchInput
              id="title"
              aria-label={t("activityTitle")}
              placeholder={t("addTitlePlaceholder")}
              value={draft.title}
              onChange={handleTitleChange}
              latitude={destCoords?.lat}
              longitude={destCoords?.lng}
              source="search"
              ref={titleInputRef}
              className="min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-lg font-semibold focus-visible:outline-2 focus-visible:outline-ring"
              onBlur={() => !isNew && commit()}
              name="title"
              required
              aria-invalid={saveError === "title" || undefined}
              aria-describedby={saveError === "title" ? "activity-save-error" : undefined}
            />
            {isSelectingPlace ? (
              <output className="text-muted-foreground mt-2 flex items-center gap-2 text-sm">
                <Spinner className="size-4" />
                {t("loadingPlaceDetails")}
              </output>
            ) : null}
          </div>

          <fieldset className="grid grid-cols-2 gap-4" aria-labelledby="time-budget-legend">
            <legend id="time-budget-legend" className="sr-only">
              {t("duration")} {t("budgetLabel")}
            </legend>

            {(
              [
                ["duration", t("duration"), t("durationHours"), t("hrs"), Hourglass],
                ["budget", t("budgetLabel"), t("budgetAmount"), t("budgetLabel"), DollarSign],
              ] as const
            ).map(([field, label, accessibleLabel, placeholder, Icon]) => (
              <div key={field}>
                <label htmlFor={field} className="mb-2 flex items-center gap-2 text-sm font-medium">
                  <Icon size={12} aria-hidden="true" />
                  <span>{label}</span>
                </label>
                <input
                  id={field}
                  value={draft[field]}
                  onChange={(event) => updateDraft({ [field]: event.target.value })}
                  onBlur={() => !isNew && commit()}
                  aria-label={accessibleLabel}
                  aria-invalid={saveError === "number" || undefined}
                  aria-describedby={saveError === "number" ? "activity-save-error" : undefined}
                  type="number"
                  placeholder={placeholder}
                  className="min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-base tabular-nums focus-visible:outline-2 focus-visible:outline-ring"
                  autoComplete="off"
                  min={0}
                  step="any"
                  inputMode="decimal"
                />
              </div>
            ))}
          </fieldset>

          <div className="grid gap-2">
            <label htmlFor="activity-address" className="flex items-center gap-2 text-sm font-medium">
              <MapPin size={12} aria-hidden="true" />
              <span>{t("activityAddress")}</span>
            </label>
            <PlaceSearchInput
              id="activity-address"
              value={draft.address}
              onChange={(val) => {
                if (typeof val === "string") {
                  updateDraft({ address: val, latitude: undefined, longitude: undefined });
                } else {
                  updateDraft({ address: val.name, latitude: val.latitude, longitude: val.longitude });
                }
              }}
              onBlur={() => !isNew && commit()}
              placeholder={t("searchAddress")}
              name="address"
              latitude={destCoords?.lat}
              longitude={destCoords?.lng}
              source="address"
            />
          </div>

          <div className="grid gap-2">
            <label htmlFor="activity-notes" className="flex items-center gap-2 text-sm font-medium">
              <AlignLeft size={12} aria-hidden="true" />
              <span>{t("activityNotes")}</span>
            </label>
            <textarea
              id="activity-notes"
              name="notes"
              value={draft.description}
              onChange={(e) => updateDraft({ description: e.target.value })}
              onBlur={() => !isNew && commit()}
              placeholder={t("addNotesPlaceholder")}
              rows={3}
              className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-ring"
            />
          </div>
        </div>
        {saveError ? (
          <p id="activity-save-error" role="alert" className="text-destructive-text px-4 pb-3 text-sm">
            {t(
              saveError === "title"
                ? "activityTitleRequired"
                : saveError === "number"
                  ? "activityNumberInvalid"
                  : "activitySaveFailed"
            )}
          </p>
        ) : null}
        <div className="sticky bottom-0 z-10 flex items-center justify-end gap-2 border-t bg-card px-5 py-3">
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
          <Button type="button" onClick={commitAndClose}>
            {t(isNew ? "addActivity" : "done")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
});
