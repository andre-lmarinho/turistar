"use client";

import { skipToken, useQuery } from "@tanstack/react-query";
import { addDays, differenceInCalendarDays } from "date-fns";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import type { DateRange } from "react-day-picker";
import { useController, useForm } from "react-hook-form";

import { tripNameSuggestion } from "@/features/plan/lib/tripNameSuggestion";
import { PlaceSearchInput } from "@/features/search/components/PlaceSearchInput";
import type { AutocompletePlace } from "@/features/search/types";
import { trpc } from "@/trpc/react";
import type { CreatePlanInput } from "@/trpc/server/routers/viewer/plan/create.schema";
import { Button } from "@/ui/components/button";
import { DateRangePicker } from "@/ui/components/calendar";
import { Form, HintsOrErrors, InputError, InputField } from "@/ui/components/form";
import { ImageIcon } from "@/ui/components/icon";
import { Spinner } from "@/ui/components/loading";
import {
  createDialogHandle,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTriggerButton,
} from "@/ui/components/overlays";

type InitialCountry = {
  name: string;
  countryCode: string;
};

const createTripDialogHandle = createDialogHandle<InitialCountry>();

type CreateTripDialogTriggerProps = Omit<ComponentProps<typeof DialogTriggerButton>, "handle" | "payload"> & {
  payload?: InitialCountry;
};

export function CreateTripDialogTrigger(props: CreateTripDialogTriggerProps) {
  return <DialogTriggerButton {...props} handle={createTripDialogHandle} />;
}

export function CreateTripDialog() {
  const router = useRouter();
  const t = useTranslations();
  const { mutateAsync, isPending } = trpc.viewer.plan.create.useMutation();

  async function createTrip(input: CreatePlanInput) {
    const { planId } = await mutateAsync(input);
    createTripDialogHandle.close();
    router.push(`/p/${planId}`);
  }

  return (
    <Dialog
      handle={createTripDialogHandle}
      onOpenChange={(open, details) => {
        if (!open && isPending && details.reason !== "imperative-action") details.cancel();
      }}>
      {({ payload }) => (
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg rounded-2xl">
          <DialogHeader
            title={t("createTrip")}
            description={t("createTripDescription")}
            closeDisabled={isPending}
          />
          <TripCreationForm
            key={payload?.countryCode}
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
  destination: Pick<AutocompletePlace, "name"> & Partial<AutocompletePlace>;
  range: DateRange | null;
  titleOverride: string | null;
};

function shortName(name: string) {
  return name.split(",")[0].trim();
}

function TripCreationForm({
  initialCountry,
  createTrip,
  loading,
}: {
  initialCountry?: InitialCountry;
  createTrip: (input: CreatePlanInput) => Promise<void>;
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
  const {
    control,
    formState: { errors },
    setError,
  } = form;
  const destination = useController({
    control,
    name: "destination",
    rules: {
      validate: (place) => Boolean(shortName(place.name)) || "chooseDestination",
    },
  });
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
  const place = destination.field.value;

  const { placeId } = place;
  const { data: coverImage } = useQuery({
    queryKey: ["place-cover", placeId],
    queryFn: placeId
      ? async ({ signal }) => {
          const params = new URLSearchParams({ placeId });
          const response = await fetch(`/api/places/details?${params}`, { signal });
          if (!response.ok) throw new Error("Failed to load place details");
          const data: { wikidataImageUrl?: string } = await response.json();
          return data.wikidataImageUrl ?? null;
        }
      : skipToken,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });

  const name = shortName(place.name);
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
          country: place.countryCode ?? place.country,
          placeId: place.placeId,
        },
        startDate: from.toISOString(),
        endDate: to.toISOString(),
      });
    } catch (err) {
      console.error("Failed to create plan", {
        destination: name,
        message: err instanceof Error ? err.message : "Unknown error",
      });
      setError("root.submit", { type: "server", message: "createPlanFailed" });
    }
  }

  return (
    <Form form={form} onSubmit={submit} noValidate className="grid gap-5 p-4">
      <div
        aria-hidden="true"
        className="grid h-36 place-items-center rounded-xl bg-muted bg-cover bg-center"
        style={{
          backgroundImage: coverImage
            ? `url("${coverImage.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}")`
            : undefined,
        }}>
        {!coverImage && <ImageIcon className="size-8 text-muted-foreground" />}
      </div>
      {errors.root?.submit && <InputError message={t("createPlanFailed")} />}
      <div className="grid gap-2">
        <label htmlFor="dest-input" className="text-sm font-medium">
          {t("destinationLabel")}
        </label>
        <PlaceSearchInput
          {...destination.field}
          id="dest-input"
          source="city-country"
          value={place.name}
          onChange={(value) =>
            destination.field.onChange(typeof value === "string" ? { name: value } : value)
          }
          placeholder={t("destinationLabel")}
          disabled={loading}
          aria-invalid={destination.fieldState.invalid}
          aria-describedby={destination.fieldState.invalid ? "destination-error" : undefined}
        />
        <HintsOrErrors fieldName="destination" id="destination-error" />
      </div>
      <InputField
        {...title.field}
        id="trip-name"
        label={t("tripNameLabel")}
        value={tripTitle}
        disabled={loading}
        aria-describedby="trip-name-hint"
        className="h-11"
      />
      <div className="grid gap-2">
        <label id="daterange-label" htmlFor="travel-dates" className="text-sm font-medium">
          {t("travelDatesLabel")}
        </label>
        <DateRangePicker
          {...dates.field}
          id="travel-dates"
          className="min-h-11"
          value={dates.field.value ?? undefined}
          onChange={(value) => dates.field.onChange(value ?? null)}
          resetOnSelect
          disabled={loading}
          aria-labelledby="daterange-label travel-dates"
          aria-describedby={dates.fieldState.invalid ? "dates-error" : undefined}
          aria-invalid={dates.fieldState.invalid}
        />
        {from && to && (
          <p className="text-xs text-muted-foreground">
            {t("dayCount", { count: differenceInCalendarDays(to, from) + 1 })}
          </p>
        )}
        <HintsOrErrors fieldName="range" id="dates-error" />
      </div>
      <div className="flex items-center justify-end gap-2">
        <Button variant="ghost" disabled={loading} onClick={() => createTripDialogHandle.close()}>
          {t("cancel")}
        </Button>
        <Button
          data-testid="create-trip-submit"
          type="submit"
          aria-disabled={loading}
          aria-busy={loading}
          className="gap-2">
          {loading && <Spinner className="size-4" />}
          {t("createTrip")}
        </Button>
      </div>
      <p role="status" className="sr-only">
        {loading ? t("creatingPlan") : ""}
      </p>
    </Form>
  );
}
