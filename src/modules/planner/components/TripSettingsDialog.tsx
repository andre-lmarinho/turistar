"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { useForm, useWatch } from "react-hook-form";
import { MAX_DESCRIPTION_LENGTH, type PlannerExperience } from "@/features/plan/types";
import { DestinationField } from "@/features/search/components/DestinationField";
import { shortPlaceName } from "@/features/search/lib/shortPlaceName";
import type { Destination } from "@/features/search/types";
import { coordinatesOf } from "@/lib/coordinates";
import { HOME_PATH } from "@/lib/urls/paths";
import type { TripRange } from "@/modules/planner/hooks/usePlannerDocument";
import { currencyOptions } from "@/modules/planner/lib/currency";
import { useTRPC } from "@/trpc/client";
import { Button } from "@/ui/components/button";
import { DateRangePicker, Form, inputStyles, Label, SelectField } from "@/ui/components/inputs";
import {
  ConfirmationDialog,
  Dialog,
  DialogContent,
  DialogHeader,
  DiscardChangesDialog,
  toast,
} from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";

type SettingsValues = { destination: Destination; currency: string; description: string };

type Props = {
  trip: PlannerExperience;
  range: TripRange;
  datesBusy: boolean;
  onRangeChange: (range: TripRange) => boolean;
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
  const [dateError, setDateError] = useState<"datesFailed" | "onlyDatesFailed" | null>(null);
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
  const { dirtyFields, isDirty, isSubmitting } = form.formState;
  const destination = useWatch({ control: form.control, name: "destination" });
  const busy = isSubmitting || remove.isPending;
  const datesValid = dateDraft === null || Boolean(dateDraft.range?.from && dateDraft.range.to && !datesBusy);
  const valid = Boolean(shortPlaceName(destination.name)) && datesValid;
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
    if (!destinationChanged && !currencyChanged && !descriptionChanged) return false;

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
        coordinates: coordinatesOf(nextDestination),
      }),
    });
    form.reset({
      destination: { ...nextDestination, name },
      currency: nextCurrency,
      description: nextDescription ?? "",
    });
    return true;
  }

  async function save(values: SettingsValues) {
    let detailsSaved: boolean;
    try {
      detailsSaved = await saveDetails(values);
    } catch {
      toast.error(t("settingsSaveFailed"));
      return;
    }
    // The planner reports a later sync failure, so this dialog only waits for the change to be accepted.
    const { from, to } = dateDraft?.range ?? {};
    if (from && to && !onRangeChange({ from, to }))
      setDateError(detailsSaved ? "onlyDatesFailed" : "datesFailed");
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
          <div className="grid gap-3">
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
                  setDateError(null);
                  setDateDraft({ range: value ?? null });
                }}
              />
              {dateDraft ? (
                <p id="date-change-hint" role="status" className="mt-1 text-xs text-muted-foreground">
                  {t("tripDatesHint")}
                </p>
              ) : null}
              {dateError && (
                <p role="alert" className="mt-1 text-sm text-destructive-text">
                  {t(dateError)}
                </p>
              )}
            </div>
          </div>
          <div>
            <SelectField
              name="currency"
              disabled={busy}
              label={t("currency")}
              options={currencies}
              triggerProps={{ "aria-describedby": dirtyFields.currency ? "currency-change-hint" : undefined }}
            />
            {dirtyFields.currency ? (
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
          <Button
            type="submit"
            className="justify-self-end"
            disabled={busy || !valid || !dirty}
            loading={isSubmitting}>
            {t("saveChanges")}
          </Button>
          {trip.isOwner ? (
            <div className="border-t pt-4">
              <ConfirmationDialog
                trigger={
                  <Button
                    icon="Trash2"
                    variant="ghost"
                    disabled={busy}
                    className="text-destructive-text hover:bg-destructive/10 hover:text-destructive-text">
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
            </div>
          ) : null}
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
