"use client";

import { useMutation } from "@tanstack/react-query";
import { differenceInCalendarDays } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { useForm, useWatch } from "react-hook-form";
import {
  MAX_DESCRIPTION_LENGTH,
  type PlannerExperience,
  type TripRange,
  type TripSettings,
} from "@/features/plan/types";
import { DestinationField } from "@/features/search/components/DestinationField";
import { shortPlaceName } from "@/features/search/lib/shortPlaceName";
import type { Destination } from "@/features/search/types";
import { coordinatesOf } from "@/lib/coordinates";
import { currencyOptions } from "@/modules/shell/lib/currency";
import { useTRPC } from "@/trpc/client";
import { Button } from "@/ui/components/button";
import { DateRangePicker, Form, InputField, inputStyles, Label, SelectField } from "@/ui/components/inputs";
import {
  ConfirmationDialog,
  Dialog,
  DialogContent,
  DialogHeader,
  DiscardChangesDialog,
  toast,
} from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";

type SettingsValues = { title: string; destination: Destination; currency: string; description: string };

type Props = {
  trip: TripSettings;
  range: TripRange;
  datesBusy?: boolean;
  /** Returns whether the change was accepted. */
  onRangeChange: (range: TripRange) => boolean | Promise<boolean>;
  onSaved: (patch: Partial<PlannerExperience>) => void;
  onDeleted: () => void;
  onClose: () => void;
};

/** Opens over the planner and over the dashboard. Each one changes the dates and leaves a deleted trip its own way. */
export function TripSettingsDialog({
  trip,
  range,
  datesBusy = false,
  onRangeChange,
  onSaved,
  onDeleted,
  onClose,
}: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const currencies = useMemo(() => currencyOptions(locale), [locale]);
  const [dateDraft, setDateDraft] = useState<{ range: DateRange | null } | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const trpc = useTRPC();
  const update = useMutation(trpc.viewer.plan.update.mutationOptions());
  const remove = useMutation(trpc.viewer.plan.delete.mutationOptions());
  const form = useForm<SettingsValues>({
    mode: "onChange",
    defaultValues: {
      title: trip.title,
      destination: { name: trip.destination },
      currency: trip.currency,
      description: trip.description ?? "",
    },
  });
  const { dirtyFields, isDirty, isSubmitting } = form.formState;
  const [destination, title] = useWatch({ control: form.control, name: ["destination", "title"] });
  const busy = isSubmitting || remove.isPending;
  const datesValid = dateDraft === null || Boolean(dateDraft.range?.from && dateDraft.range.to && !datesBusy);
  const valid = Boolean(shortPlaceName(destination.name)) && Boolean(title.trim()) && datesValid;
  const dirty = isDirty || dateDraft !== null;
  const shownRange = dateDraft === null ? range : (dateDraft.range ?? undefined);

  function requestClose() {
    if (busy) return;
    if (dirty) setDiscardOpen(true);
    else onClose();
  }

  async function saveDetails({
    title: nextTitle,
    destination: nextDestination,
    currency: nextCurrency,
    description,
  }: SettingsValues) {
    const saved = form.formState.defaultValues;
    const name = nextDestination.name.trim();
    const { latitude, longitude, country } = nextDestination;
    const destinationChanged =
      name !== saved?.destination?.name ||
      latitude !== saved.destination.latitude ||
      longitude !== saved.destination.longitude ||
      country !== saved.destination.country;
    const trimmedTitle = nextTitle.trim();
    const titleChanged = trimmedTitle !== saved?.title;
    const currencyChanged = nextCurrency !== saved?.currency;
    const descriptionChanged = description !== saved?.description;
    const nextDescription = description.trim() || null;
    if (!titleChanged && !destinationChanged && !currencyChanged && !descriptionChanged) return;

    await update.mutateAsync({
      planId: trip.planId,
      title: titleChanged ? trimmedTitle : undefined,
      destination: destinationChanged ? { ...nextDestination, name } : undefined,
      currency: currencyChanged ? nextCurrency : undefined,
      description: descriptionChanged ? nextDescription : undefined,
    });
    onSaved({
      ...(titleChanged && { title: trimmedTitle }),
      ...(currencyChanged && { currency: nextCurrency }),
      ...(descriptionChanged && { description: nextDescription }),
      ...(destinationChanged && {
        destination: name,
        coordinates: coordinatesOf(nextDestination),
      }),
    });
    form.reset({
      title: trimmedTitle,
      destination: { ...nextDestination, name },
      currency: nextCurrency,
      description: nextDescription ?? "",
    });
  }

  async function save(values: SettingsValues) {
    try {
      await saveDetails(values);
    } catch {
      toast.error(t("settingsSaveFailed"));
      return;
    }
    // The planner reports a later sync failure, so this dialog only waits for the change to be accepted.
    const { from, to } = dateDraft?.range ?? {};
    if (from && to && !(await onRangeChange({ from, to }))) toast.error(t("settingsSaveFailed"));
    else onClose();
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) requestClose();
      }}>
      <DialogContent className="max-w-xl">
        <DialogHeader title={t("tripSettings")} description={t("tripSettingsHint")} closeDisabled={busy} />
        <Form form={form} noValidate className="grid grid-cols-1 gap-5 p-4 sm:p-5" onSubmit={save}>
          <DestinationField id="trip-destination" disabled={busy} prominent />
          <div>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <Label id="trip-dates-label" htmlFor="trip-dates" className="mb-0">
                {t("travelDatesLabel")}
              </Label>
              {shownRange?.from && shownRange.to ? (
                <p id="trip-dates-count" className="text-xs text-muted-foreground tabular-nums">
                  {t("dayCount", { count: differenceInCalendarDays(shownRange.to, shownRange.from) + 1 })}
                </p>
              ) : null}
            </div>
            <DateRangePicker
              split
              id="trip-dates"
              value={shownRange}
              disabled={busy || datesBusy}
              aria-labelledby="trip-dates-label trip-dates"
              aria-describedby={dateDraft ? "trip-dates-count date-change-hint" : "trip-dates-count"}
              onChange={(value) => {
                setDateDraft({ range: value ?? null });
              }}
            />
            {dateDraft ? (
              <p id="date-change-hint" role="status" className="mt-2 text-xs text-muted-foreground">
                {t("tripDatesHint")}
              </p>
            ) : null}
          </div>
          <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2">
            <InputField
              id="trip-title"
              label={t("tripNameLabel")}
              disabled={busy}
              className="h-11 px-3"
              {...form.register("title", { validate: (value) => Boolean(value.trim()) || "chooseTripName" })}
            />
            <div>
              <SelectField
                name="currency"
                disabled={busy}
                label={t("currency")}
                options={currencies}
                className="h-11 px-3"
                triggerProps={{
                  "aria-describedby": dirtyFields.currency ? "currency-change-hint" : undefined,
                }}
              />
              {dirtyFields.currency ? (
                <p id="currency-change-hint" role="status" className="mt-2 text-xs text-muted-foreground">
                  {t("currencyHint")}
                </p>
              ) : null}
            </div>
          </div>
          <div>
            <Label htmlFor="trip-description">{t("descriptionLabel")}</Label>
            <textarea
              id="trip-description"
              className={cn(inputStyles, "min-h-20 px-3 py-2")}
              maxLength={MAX_DESCRIPTION_LENGTH}
              disabled={busy}
              {...form.register("description")}
            />
          </div>
          <div className="-mx-4 flex flex-wrap items-center justify-end gap-2 border-t px-4 pt-4 sm:-mx-5 sm:px-5">
            {trip.isOwner ? (
              <ConfirmationDialog
                trigger={
                  <Button
                    icon="Trash2"
                    variant="ghost"
                    disabled={busy}
                    className="min-h-11 text-destructive-text hover:bg-destructive/10 max-sm:order-last max-sm:w-full sm:me-auto">
                    {t("deletePlanner")}
                  </Button>
                }
                title={t("deletePlanner")}
                description={t("deletePlannerDescription")}
                confirmLabel={t("deleteAction")}
                pendingLabel={t("deleting")}
                onConfirm={async () => {
                  await remove.mutateAsync({ planId: trip.planId });
                  onDeleted();
                }}
              />
            ) : null}
            <Button variant="ghost" className="min-h-11 px-4" disabled={busy} onClick={requestClose}>
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              className="min-h-11 px-4 max-sm:flex-1"
              disabled={busy || !valid || !dirty}
              loading={isSubmitting}>
              {t("saveChanges")}
            </Button>
          </div>
        </Form>
      </DialogContent>
      <DiscardChangesDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        description={t("discardSettings")}
        onConfirm={onClose}
      />
    </Dialog>
  );
}
