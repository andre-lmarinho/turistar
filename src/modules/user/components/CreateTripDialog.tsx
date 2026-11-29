"use client";

import { addDays, differenceInCalendarDays } from "date-fns";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ComponentProps, SubmitEvent } from "react";
import { useRef, useState } from "react";
import type { DateRange } from "react-day-picker";

import { tripNameSuggestion } from "@/features/plan/lib/tripNameSuggestion";
import type { CreatePlannerPlanResult } from "@/features/plan/services/PlanService";
import { PlaceSearchInput } from "@/features/search/components/PlaceSearchInput";
import type { AutocompletePlace } from "@/features/search/types";
import { trpc } from "@/trpc/react";
import { Button } from "@/ui/components/button";
import { DateRangePicker } from "@/ui/components/calendar";
import {
  createDialogHandle,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTriggerButton,
} from "@/ui/components/dialog";
import { Input, InputError } from "@/ui/components/form";
import { Spinner } from "@/ui/components/loading";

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
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [triggerId, setTriggerId] = useState<string | null>(null);

  return (
    <Dialog
      handle={createTripDialogHandle}
      open={open}
      triggerId={triggerId}
      onOpenChange={(next, details) => {
        if (creating) {
          details.cancel();
          return;
        }

        if (next) {
          setTriggerId(details.trigger?.id ?? null);
        }

        setOpen(next);
      }}>
      {({ payload }) => (
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg rounded-2xl">
          <DialogHeader
            title={t("createTrip")}
            description={t("createTripDescription")}
            closeDisabled={creating}
          />
          <TripCreationForm
            key={payload?.countryCode ?? "default"}
            initialCountry={payload}
            onPlanCreated={({ planId }) => {
              setOpen(false);
              router.push(`/p/${planId}`);
            }}
            onPendingChange={setCreating}
            onCancel={() => setOpen(false)}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

type TripCreationFormProps = {
  initialCountry?: InitialCountry;
  onPlanCreated: (plan: CreatePlannerPlanResult) => void;
  onPendingChange?: (pending: boolean) => void;
  onCancel?: () => void;
};

function getDefaultRange(): DateRange {
  const from = new Date();
  return { from, to: addDays(from, 7) };
}

export function TripCreationForm({
  initialCountry,
  onPlanCreated,
  onPendingChange,
  onCancel,
}: TripCreationFormProps) {
  const t = useTranslations();
  const [range, setRange] = useState<DateRange | undefined>(getDefaultRange);
  const [destination, setDestination] = useState<
    string | (Pick<AutocompletePlace, "name"> & Partial<AutocompletePlace>)
  >(initialCountry ?? "");
  const [titleOverride, setTitleOverride] = useState<string | null>(null);
  const place = typeof destination === "string" ? undefined : destination;
  const name = typeof destination === "string" ? destination : destination.name;
  const destinationName = name.split(",")[0].trim();
  const suggestion = range?.from && range.to ? tripNameSuggestion(range.from, range.to) : null;
  const suggestedTitle =
    destinationName && suggestion
      ? suggestion.type === "weekend"
        ? t("tripNameWeekendSuggestion", { destination: destinationName })
        : t("tripNameDurationSuggestion", { count: suggestion.days, destination: destinationName })
      : "";
  const title = titleOverride ?? suggestedTitle;
  const [error, setError] = useState<"destination" | "dates" | "title" | "submit" | null>(null);
  const destinationRef = useRef<HTMLInputElement>(null);
  const datesRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const createPlan = trpc.viewer.plan.create.useMutation();
  const loading = createPlan.isPending;

  function handleRangeChange(nextRange: DateRange | undefined) {
    setRange(nextRange);
    if (error === "dates" && nextRange?.from && nextRange.to) setError(null);
  }

  function handleDestChange(val: string | AutocompletePlace) {
    if (error === "destination") setError(null);
    setDestination(val);
  }

  const handleSubmit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (submitting.current) return;

    setError(null);
    const destParam = name.split(",")[0].trim();
    if (!destParam) {
      setError("destination");
      destinationRef.current?.focus();
      return;
    }
    if (!range?.from || !range?.to) {
      setError("dates");
      datesRef.current?.focus();
      return;
    }
    if (!title.trim()) {
      setError("title");
      titleRef.current?.focus();
      return;
    }

    submitting.current = true;
    onPendingChange?.(true);
    try {
      const planResult = await createPlan.mutateAsync({
        title: title.trim(),
        destination: {
          name: destParam,
          latitude: place?.latitude,
          longitude: place?.longitude,
          country: place?.countryCode ?? place?.country,
          placeId: place?.placeId,
        },
        startDate: range.from.toISOString(),
        endDate: range.to.toISOString(),
      });

      onPlanCreated(planResult);
      setRange(getDefaultRange());
      setDestination("");
      setTitleOverride(null);
    } catch (err) {
      console.error("Failed to create plan", {
        destination: destParam,
        message: err instanceof Error ? err.message : "Unknown error",
      });
      setError("submit");
    } finally {
      submitting.current = false;
      onPendingChange?.(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5 px-5 pt-4 sm:px-6">
      <p className="text-sm text-muted-foreground">{t("createTripDescription")}</p>
      {error === "submit" ? <InputError message={t("createPlanFailed")} /> : null}
      <div className="grid gap-2">
        <label htmlFor="dest-input" className="text-sm font-medium">
          {t("destinationLabel")}
        </label>
        <PlaceSearchInput
          id="dest-input"
          ref={destinationRef}
          name="destination"
          disabled={loading}
          aria-invalid={error === "destination"}
          aria-describedby={error === "destination" ? "destination-error" : undefined}
          value={name}
          onChange={handleDestChange}
          placeholder={t("destinationLabel")}
          source="city-country"
        />
        {error === "destination" ? (
          <InputError id="destination-error" message={t("chooseDestination")} />
        ) : null}
      </div>

      <div className="grid gap-2">
        <label htmlFor="trip-name" className="text-sm font-medium">
          {t("tripNameLabel")}
        </label>
        <Input
          id="trip-name"
          ref={titleRef}
          name="title"
          value={title}
          onChange={(event) => {
            setTitleOverride(event.target.value);
            if (error === "title") setError(null);
          }}
          disabled={loading}
          aria-invalid={error === "title"}
          aria-describedby={error === "title" ? "trip-name-error" : "trip-name-hint"}
          className="h-11"
        />
        <p id="trip-name-hint" className="text-xs text-muted-foreground">
          {t("tripNameSuggestionHint")}
        </p>
        {error === "title" ? <InputError id="trip-name-error" message={t("chooseTripName")} /> : null}
      </div>

      <div className="grid gap-2">
        <label id="daterange-label" htmlFor="travel-dates" className="text-sm font-medium">
          {t("travelDatesLabel")}
        </label>

        <DateRangePicker
          className="min-h-11"
          id="travel-dates"
          ref={datesRef}
          value={range}
          onChange={handleRangeChange}
          resetOnSelect
          disabled={loading}
          aria-labelledby="daterange-label travel-dates"
          aria-describedby={error === "dates" ? "dates-error" : undefined}
          aria-invalid={error === "dates"}
        />
        {range?.from && range.to && (
          <p className="text-xs text-muted-foreground">
            {t("dayCount", { count: differenceInCalendarDays(range.to, range.from) + 1 })}
          </p>
        )}
        {error === "dates" ? <InputError id="dates-error" message={t("selectTravelDates")} /> : null}
      </div>

      <footer className="-mx-5 flex items-center justify-end gap-2 px-5 py-3 sm:-mx-6 sm:px-6">
        {onCancel && (
          <Button variant="ghost" disabled={loading} onClick={onCancel}>
            {t("cancel")}
          </Button>
        )}
        <Button
          data-testid="create-trip-submit"
          type="submit"
          aria-disabled={loading}
          aria-busy={loading}
          className="gap-2">
          {loading ? <Spinner className="size-4" /> : null}
          {t("createTrip")}
        </Button>
      </footer>
      <p role="status" className="sr-only">
        {loading ? t("creatingPlan") : ""}
      </p>
    </form>
  );
}
