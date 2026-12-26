"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { useController, useForm, useWatch } from "react-hook-form";
import { MAX_DESCRIPTION_LENGTH, type PlannerExperience } from "@/features/plan/types";
import { DestinationField, destinationShortName } from "@/features/search/components/DestinationField";
import type { Destination } from "@/features/search/types";
import { HOME_PATH } from "@/lib/urls/paths";
import { useTRPC } from "@/trpc/client";
import { Button } from "@/ui/components/button";
import { DateRangePicker, Form, inputStyles, Label, Select } from "@/ui/components/inputs";
import {
  ConfirmationDialog,
  Dialog,
  DialogContent,
  DialogHeader,
  DiscardChangesDialog,
  toast,
} from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";
import { currencyOptions } from "../lib/currency";

type SettingsValues = { destination: Destination; currency: string; description: string };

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
  const locale = useLocale();
  const currencies = useMemo(() => currencyOptions(locale), [locale]);
  const router = useRouter();
  const [dateDraft, setDateDraft] = useState<{ range: DateRange | null } | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const trpc = useTRPC();
  const update = useMutation(trpc.viewer.plan.update.mutationOptions());
  const remove = useMutation(trpc.viewer.plan.delete.mutationOptions());
  const form = useForm<SettingsValues>({
    mode: "onChange",
    defaultValues: {
      destination: { name: trip.destination },
      currency: trip.currency,
      description: trip.description ?? "",
    },
  });
  const { isDirty, isSubmitting } = form.formState;
  const destination = useWatch({ control: form.control, name: "destination" });
  const currency = useController({ control: form.control, name: "currency" });
  const busy = isSubmitting || remove.isPending;
  const datesValid = dateDraft === null || Boolean(dateDraft.range?.from && dateDraft.range.to && !datesBusy);
  const valid = Boolean(destinationShortName(destination)) && datesValid;
  const dirty = isDirty || dateDraft !== null;

  async function saveDetails({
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
    const currencyChanged = nextCurrency !== saved?.currency;
    const descriptionChanged = description !== saved?.description;
    const nextDescription = description.trim() || null;
    if (!destinationChanged && !currencyChanged && !descriptionChanged) return;

    await update.mutateAsync({
      planId: trip.planId,
      destination: destinationChanged ? { ...nextDestination, name } : undefined,
      currency: currencyChanged ? nextCurrency : undefined,
      description: descriptionChanged ? nextDescription : undefined,
    });
    onSaved({
      ...(currencyChanged && { currency: nextCurrency }),
      ...(descriptionChanged && { description: nextDescription }),
      ...(destinationChanged && {
        destination: name,
        coordinates:
          latitude !== undefined && longitude !== undefined ? { lat: latitude, lng: longitude } : null,
      }),
    });
    form.reset({
      destination: { ...nextDestination, name },
      currency: nextCurrency,
      description: nextDescription ?? "",
    });
  }

  async function save(values: SettingsValues) {
    if (busy || !valid || !dirty) return;
    try {
      await saveDetails(values);
    } catch {
      toast.error(t("settingsSaveFailed"));
      return;
    }
    // The planner reports a later sync failure, so this dialog only waits for the change to be accepted.
    if (dateDraft?.range && !onRangeChange(dateDraft.range)) toast.error(t("settingsSaveFailed"));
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
      <DialogContent className="max-w-xl">
        <DialogHeader title={t("tripSettings")} description={t("tripSettingsHint")} closeDisabled={busy} />
        <Form form={form} noValidate className="grid gap-5 p-4 sm:p-5" onSubmit={save}>
          <DestinationField id="trip-destination" disabled={busy} />
          <div>
            <Label id="trip-dates-label" htmlFor="trip-dates">
              {t("travelDatesLabel")}
            </Label>
            <DateRangePicker
              id="trip-dates"
              value={dateDraft === null ? range : (dateDraft.range ?? undefined)}
              disabled={busy || datesBusy}
              aria-labelledby="trip-dates-label trip-dates"
              aria-describedby={dateDraft ? "date-change-hint" : undefined}
              onChange={(value) => {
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
            <Select
              name={currency.field.name}
              value={currency.field.value}
              onValueChange={(value) => value && currency.field.onChange(value)}
              disabled={busy}
              label={t("currency")}
              options={currencies}
              triggerProps={{
                ref: currency.field.ref,
                onBlur: currency.field.onBlur,
                "aria-describedby": currency.fieldState.isDirty ? "currency-change-hint" : undefined,
              }}
            />
            {currency.fieldState.isDirty ? (
              <p id="currency-change-hint" role="status" className="mt-1 text-xs text-muted-foreground">
                {t("currencyHint")}
              </p>
            ) : null}
          </div>
          <div>
            <Label htmlFor="trip-description">{t("descriptionLabel")}</Label>
            <textarea
              id="trip-description"
              className={cn(inputStyles, "min-h-20 py-2")}
              maxLength={MAX_DESCRIPTION_LENGTH}
              disabled={busy}
              {...form.register("description")}
            />
          </div>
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
                onConfirm={async () => {
                  await remove.mutateAsync({ planId: trip.planId });
                  router.push(HOME_PATH);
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
      <DiscardChangesDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        description={t("discardSettings")}
        onConfirm={onClose}
      />
    </Dialog>
  );
}
