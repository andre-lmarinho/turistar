"use client";

import { addDays, differenceInCalendarDays } from "date-fns";
import { useTranslations } from "next-intl";

import type { SubmitEvent } from "react";
import { useRef, useState } from "react";
import type { DateRange } from "react-day-picker";
import type { CreatePlannerPlanResult } from "@/features/plan/services/PlanService";
import { PlaceSearchInput } from "@/features/search/components/PlaceSearchInput";
import type { AutocompletePlace } from "@/features/search/types";
import { trpc } from "@/trpc/react";
import { Button } from "@/ui/components/button/Button";
import { DateRangePicker } from "@/ui/components/calendar/DateRangePicker";
import { Spinner } from "@/ui/components/loading/Spinner";

type PlannerCreationFormProps = {
  onPlanCreated: (plan: CreatePlannerPlanResult) => void;
  onPendingChange?: (pending: boolean) => void;
  onCancel?: () => void;
};

function getDefaultRange(): DateRange {
  return {
    from: new Date(),
    to: addDays(new Date(), 7),
  };
}

export function PlannerCreationForm({ onPlanCreated, onPendingChange, onCancel }: PlannerCreationFormProps) {
  const t = useTranslations();
  const [range, setRange] = useState<DateRange | undefined>(getDefaultRange());
  const [dest, setDest] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [destCountry, setDestCountry] = useState<string | null>(null);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [error, setError] = useState<{ field: "destination" | "dates" | "submit"; message: string } | null>(
    null
  );
  const destinationRef = useRef<HTMLInputElement>(null);
  const datesRef = useRef<HTMLButtonElement>(null);
  const submitting = useRef(false);
  const createPlan = trpc.viewer.plan.create.useMutation();
  const loading = createPlan.isPending;

  function handleRangeChange(nextRange: DateRange | undefined) {
    setRange(nextRange);
    if (nextRange?.from && nextRange?.to) {
      setError((current) => (current?.field === "dates" ? null : current));
    }
  }

  function handleDestChange(val: string | AutocompletePlace) {
    setError((current) => (current?.field === "destination" ? null : current));
    if (typeof val === "string") {
      setDest(val);
      setCoords(null);
      setDestCountry(null);
      setPlaceId(null);
    } else {
      setDest(val.name);
      setCoords({ lat: val.latitude, lng: val.longitude });
      setDestCountry(val.countryCode ?? val.country ?? null);
      setPlaceId(val.placeId ?? null);
    }
  }

  const handleSubmit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (submitting.current) return;

    setError(null);
    const destParam = dest.trim().split(",")[0];
    if (!destParam) {
      setError({ field: "destination", message: t("chooseDestination") });
      destinationRef.current?.focus();
      return;
    }
    if (!range?.from || !range?.to) {
      setError({ field: "dates", message: t("selectTravelDates") });
      datesRef.current?.focus();
      return;
    }

    submitting.current = true;
    onPendingChange?.(true);
    try {
      const planResult = await createPlan.mutateAsync({
        title: destParam,
        destination: {
          name: destParam,
          latitude: coords?.lat,
          longitude: coords?.lng,
          country: destCountry ?? undefined,
          placeId: placeId ?? undefined,
        },
        startDate: range.from.toISOString(),
        endDate: range.to.toISOString(),
      });

      onPlanCreated(planResult);
      setRange(getDefaultRange());
      setDest("");
      setCoords(null);
      setDestCountry(null);
      setPlaceId(null);
    } catch (err) {
      console.error("Failed to create plan", {
        destination: destParam,
        message: err instanceof Error ? err.message : "Unknown error",
      });
      setError({ field: "submit", message: t("createPlanFailed") });
    } finally {
      submitting.current = false;
      onPendingChange?.(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5 px-5 pt-4 sm:px-6">
      <p className="text-sm text-muted-foreground">{t("createTripDescription")}</p>
      <div className="grid gap-2">
        <label htmlFor="dest-input" className="text-sm font-medium">
          {t("destinationLabel")}
        </label>
        <PlaceSearchInput
          id="dest-input"
          ref={destinationRef}
          name="destination"
          disabled={loading}
          aria-invalid={error?.field === "destination"}
          aria-describedby={error?.field === "destination" ? "destination-error" : undefined}
          value={dest}
          onChange={handleDestChange}
          placeholder={t("destinationLabel")}
          source="city-country"
        />
        {error?.field === "destination" ? (
          <p id="destination-error" role="alert" className="text-destructive-text text-sm">
            {error.message}
          </p>
        ) : null}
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
          disabled={loading}
          aria-labelledby="daterange-label travel-dates"
          aria-describedby={error?.field === "dates" ? "dates-error" : undefined}
          aria-invalid={error?.field === "dates"}
        />
        {range?.from && range.to && (
          <p className="text-xs text-muted-foreground">
            {t("dayCount", { count: differenceInCalendarDays(range.to, range.from) + 1 })}
          </p>
        )}
        {error?.field === "dates" ? (
          <p id="dates-error" role="alert" className="text-destructive-text text-sm">
            {error.message}
          </p>
        ) : null}
      </div>

      {error?.field === "submit" && (
        <p role="alert" className="text-destructive-text text-sm">
          {error.message}
        </p>
      )}
      <footer className="-mx-5 flex items-center justify-end gap-2 border-t px-5 py-3 sm:-mx-6 sm:px-6">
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
          className="min-h-11 gap-2">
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
