"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { DateRange } from "react-day-picker";
import { useController, useForm } from "react-hook-form";
import { descriptionLimit } from "@/features/plan/lib/tripSettings";
import type { PlannerExperience } from "@/features/plan/services/PlanService";
import { PlaceSearchInput } from "@/features/search/components/PlaceSearchInput";
import type { AutocompletePlace } from "@/features/search/types";
import { trpc } from "@/trpc/react";
import { Button } from "@/ui/components/button";
import {
  DateRangePicker,
  FieldErrorMessage,
  Form,
  InputError,
  inputStyles,
  Label,
} from "@/ui/components/inputs";
import { ConfirmationDialog, Dialog, DialogContent, DialogHeader } from "@/ui/components/overlays";

type DestinationValue = { name: string } & Partial<Omit<AutocompletePlace, "name">>;
type SettingsValues = { destination: DestinationValue; description: string };

type Props = {
  trip: PlannerExperience;
  range?: DateRange;
  datesBusy: boolean;
  onRangeChange: (range: DateRange) => boolean;
  onSaved: (patch: Partial<PlannerExperience>) => void;
  onClose: () => void;
};

/** The trip name is not here: it is edited in the planner header, behind this dialog. */
export function TripSettingsDialog({ trip, range, datesBusy, onRangeChange, onSaved, onClose }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [dateDraft, setDateDraft] = useState<{ range: DateRange | null } | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const update = trpc.viewer.plan.update.useMutation();
  const remove = trpc.viewer.plan.delete.useMutation();
  const form = useForm<SettingsValues>({
    mode: "onChange",
    defaultValues: {
      destination: { name: trip.destination },
      description: trip.description ?? "",
    },
  });
  const destination = useController({
    control: form.control,
    name: "destination",
    rules: { validate: (value) => Boolean(value.name.trim()) || "chooseDestination" },
  });
  const { isDirty, isSubmitting } = form.formState;
  const busy = isSubmitting || remove.isPending;
  const datesValid = dateDraft === null || Boolean(dateDraft.range?.from && dateDraft.range.to && !datesBusy);
  const valid = Boolean(destination.field.value.name.trim()) && datesValid;
  const dirty = isDirty || dateDraft !== null;

  async function saveDetails({ destination: nextDestination, description }: SettingsValues) {
    const saved = form.formState.defaultValues;
    const name = nextDestination.name.trim();
    const { latitude, longitude, countryCode } = nextDestination;
    const country = countryCode ?? nextDestination.country;
    const destinationChanged =
      name !== saved?.destination?.name ||
      latitude !== saved.destination.latitude ||
      longitude !== saved.destination.longitude ||
      nextDestination.country !== saved.destination.country ||
      countryCode !== saved.destination.countryCode;
    const descriptionChanged = description !== saved?.description;
    const nextDescription = description.trim() || null;
    if (!destinationChanged && !descriptionChanged) return;

    await update.mutateAsync({
      planId: trip.planId,
      destination: destinationChanged
        ? { ...nextDestination, name, ...(country !== undefined && { country }) }
        : undefined,
      description: descriptionChanged ? nextDescription : undefined,
    });
    onSaved({
      ...(descriptionChanged && { description: nextDescription }),
      ...(destinationChanged && {
        destination: name,
        coordinates:
          latitude !== undefined && longitude !== undefined ? { lat: latitude, lng: longitude } : undefined,
      }),
    });
    // The dialog stays open if the dates fail next, so do not send these values again.
    form.reset({ destination: { ...nextDestination, name }, description: nextDescription ?? "" });
  }

  async function save(values: SettingsValues) {
    if (busy || !valid || !dirty) return;
    setSaveFailed(false);
    try {
      await saveDetails(values);
    } catch {
      setSaveFailed(true);
      return;
    }
    // The planner reports a later sync failure, so this dialog only waits for the change to be accepted.
    if (dateDraft?.range && !onRangeChange(dateDraft.range)) setSaveFailed(true);
    else onClose();
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (open || busy) return;
        if (dirty) setDiscardOpen(true);
        else onClose();
      }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto overscroll-contain">
        <DialogHeader title={t("tripSettings")} description={t("tripSettingsHint")} closeDisabled={busy} />
        <Form
          form={form}
          noValidate
          className="grid gap-5 p-4 sm:p-5"
          onChange={() => setSaveFailed(false)}
          onSubmit={save}>
          <div>
            <Label htmlFor="trip-destination">{t("destinationLabel")}</Label>
            <PlaceSearchInput
              id="trip-destination"
              source="city-country"
              value={destination.field.value.name}
              onChange={(value) =>
                destination.field.onChange(typeof value === "string" ? { name: value } : value)
              }
              disabled={busy}
              aria-invalid={destination.fieldState.invalid}
              aria-describedby={destination.fieldState.invalid ? "destination-error" : undefined}
            />
            <FieldErrorMessage fieldName="destination" id="destination-error" />
          </div>
          <div>
            <Label id="trip-dates-label" htmlFor="trip-dates">
              {t("travelDatesLabel")}
            </Label>
            <DateRangePicker
              id="trip-dates"
              value={dateDraft === null ? range : (dateDraft.range ?? undefined)}
              resetOnSelect
              disabled={busy || datesBusy}
              aria-labelledby="trip-dates-label trip-dates"
              aria-describedby={dateDraft ? "date-change-hint" : undefined}
              onChange={(value) => {
                setSaveFailed(false);
                setDateDraft({ range: value ?? null });
              }}
            />
            {dateDraft ? (
              <p id="date-change-hint" role="status" className="mt-1 text-xs text-muted-foreground">
                {t("tripDatesHint")}
              </p>
            ) : null}
          </div>
          <div>
            <Label htmlFor="trip-description">{t("descriptionLabel")}</Label>
            <textarea
              id="trip-description"
              className={`${inputStyles()} min-h-20 py-2`}
              maxLength={descriptionLimit}
              disabled={busy}
              {...form.register("description")}
            />
          </div>
          {saveFailed ? <InputError message={t("settingsSaveFailed")} /> : null}
          <div className="flex items-center gap-2">
            {trip.isOwner ? (
              <ConfirmationDialog
                trigger={
                  <Button
                    type="button"
                    icon="Trash2"
                    variant="ghost"
                    disabled={busy}
                    className="text-muted-foreground">
                    {t("deletePlanner")}
                  </Button>
                }
                title={t("deletePlanner")}
                description={t("deletePlannerDescription")}
                confirmLabel={t("deleteAction")}
                pendingLabel={t("deleting")}
                isPending={remove.isPending}
                onConfirm={async () => {
                  router.push(await remove.mutateAsync({ planId: trip.planId }));
                  router.refresh();
                }}
              />
            ) : null}
            <Button
              type="submit"
              className="ml-auto"
              disabled={busy || !valid || !dirty}
              loading={isSubmitting}>
              {t("saveChanges")}
            </Button>
          </div>
        </Form>
      </DialogContent>
      <ConfirmationDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title={t("discardSettingsTitle")}
        description={t("discardSettings")}
        confirmLabel={t("discardAction")}
        onConfirm={onClose}
      />
    </Dialog>
  );
}
