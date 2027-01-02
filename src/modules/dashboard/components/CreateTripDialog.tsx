"use client";

import { useMutation } from "@tanstack/react-query";
import { addDays, differenceInCalendarDays } from "date-fns";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { DateRange } from "react-day-picker";
import { useController, useForm, useWatch } from "react-hook-form";

import { toDayId } from "@/features/activity/lib/dayOperations";
import { tripNameSuggestion } from "@/features/plan/lib/tripNameSuggestion";
import type { NewTrip } from "@/features/plan/types";
import { DestinationField } from "@/features/search/components/DestinationField";
import { shortPlaceName } from "@/features/search/lib/shortPlaceName";
import type { Destination } from "@/features/search/types";
import { planPath } from "@/lib/urls/paths";
import { useTRPC } from "@/trpc/client";
import { Button } from "@/ui/components/button";
import { DateRangePicker, FieldErrorMessage, Form, InputField, Label } from "@/ui/components/inputs";
import { createDialog, Dialog, DialogContent, DialogHeader, toast } from "@/ui/components/overlays";

type InitialCountry = {
  name: string;
  country: string;
};

const { handle: createTripDialogHandle, Trigger: CreateTripDialogTrigger } = createDialog<InitialCountry>();

export { CreateTripDialogTrigger };

export function CreateTripDialog() {
  const router = useRouter();
  const t = useTranslations();
  const trpc = useTRPC();
  const { mutateAsync, isPending } = useMutation(trpc.viewer.plan.create.mutationOptions());

  async function createTrip(input: NewTrip) {
    const { planId } = await mutateAsync(input);
    createTripDialogHandle.close();
    router.push(planPath(planId));
  }

  return (
    <Dialog
      handle={createTripDialogHandle}
      onOpenChange={(open, details) => {
        if (!open && isPending && details.reason !== "imperative-action") details.cancel();
      }}>
      {({ payload }) => (
        <DialogContent
          className="max-w-lg"
          // On touch, focusing the field would open the keyboard over the form.
          initialFocus={(openType) => openType === "touch" || document.getElementById("dest-input")}>
          <DialogHeader
            title={t("createTrip")}
            description={t("createTripDescription")}
            closeDisabled={isPending}
          />
          <TripCreationForm
            key={payload?.country}
            initialCountry={payload}
            createTrip={createTrip}
            loading={isPending}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

type TripCreationValues = {
  destination: Destination;
  range: DateRange | null;
  titleOverride: string | null;
};

function TripCreationForm({
  initialCountry,
  createTrip,
  loading,
}: {
  initialCountry?: InitialCountry;
  createTrip: (input: NewTrip) => Promise<void>;
  loading: boolean;
}) {
  const t = useTranslations();
  const today = new Date();
  const form = useForm<TripCreationValues>({
    defaultValues: {
      destination: initialCountry ?? { name: "" },
      range: { from: today, to: addDays(today, 7) },
      titleOverride: null,
    },
  });
  const { control } = form;
  const place = useWatch({ control, name: "destination" });
  const title = useController({
    control,
    name: "titleOverride",
    rules: {
      validate: (value) => value === null || Boolean(value.trim()) || "chooseTripName",
    },
  });
  const dates = useController({
    control,
    name: "range",
    rules: {
      validate: (range) => Boolean(range?.from && range.to) || "selectTravelDates",
    },
  });
  const { from, to } = dates.field.value ?? {};

  const name = shortPlaceName(place.name);
  const suggestion = from && to ? tripNameSuggestion(from, to) : null;
  const suggestedTitle =
    name && suggestion
      ? suggestion.type === "weekend"
        ? t("tripNameWeekendSuggestion", { destination: name })
        : t("tripNameDurationSuggestion", { count: suggestion.days, destination: name })
      : "";
  const tripTitle = title.field.value ?? suggestedTitle;

  async function submit() {
    if (!from || !to) return;
    try {
      await createTrip({
        title: tripTitle.trim(),
        destination: {
          name: place.name.trim(),
          latitude: place.latitude,
          longitude: place.longitude,
          country: place.country,
          placeId: place.placeId,
        },
        startDate: toDayId(from),
        endDate: toDayId(to),
      });
    } catch (err) {
      console.error("Failed to create plan", {
        destination: name,
        message: err instanceof Error ? err.message : "Unknown error",
      });
      toast.error(t("createPlanFailed"));
    }
  }

  return (
    <Form form={form} onSubmit={submit} noValidate className="grid gap-5 p-4 sm:p-5">
      <DestinationField id="dest-input" disabled={loading} prominent />
      <div className="grid gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <Label id="daterange-label" htmlFor="travel-dates" className="mb-0">
            {t("travelDatesLabel")}
          </Label>
          {from && to && (
            <p id="trip-duration" className="text-xs text-muted-foreground tabular-nums">
              {t("dayCount", { count: differenceInCalendarDays(to, from) + 1 })}
            </p>
          )}
        </div>
        <DateRangePicker
          {...dates.field}
          split
          id="travel-dates"
          value={dates.field.value ?? undefined}
          onChange={(value) => dates.field.onChange(value ?? null)}
          disabled={loading}
          aria-labelledby="daterange-label travel-dates"
          aria-describedby={dates.fieldState.invalid ? "dates-error" : "trip-duration"}
          aria-invalid={dates.fieldState.invalid}
        />
        <FieldErrorMessage fieldName="range" id="dates-error" />
      </div>
      <div>
        <InputField
          {...title.field}
          id="trip-name"
          label={t("tripNameLabel")}
          value={tripTitle}
          placeholder={t("tripNamePlaceholder")}
          disabled={loading}
          aria-describedby="trip-name-hint"
          className="h-11 px-3"
        />
        <p id="trip-name-hint" className="mt-2 text-xs text-muted-foreground">
          {t("tripNameHint")}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="ghost"
          className="min-h-11 px-4"
          disabled={loading}
          onClick={() => createTripDialogHandle.close()}>
          {t("cancel")}
        </Button>
        <Button className="min-h-11 px-4" data-testid="create-trip-submit" type="submit" loading={loading}>
          {t("createTrip")}
        </Button>
      </div>
      <p role="status" className="sr-only">
        {loading ? t("creatingPlan") : ""}
      </p>
    </Form>
  );
}
