"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo, useRef, useState } from "react";

import type { UserDestination } from "@/features/plan/repositories/PlanRepository";
import { CreateTripDialogTrigger } from "@/modules/user/components/CreateTripDialog";
import { buildCountrySummaries } from "@/modules/user/lib/dashboardModel";
import { loadMapCountries } from "@/modules/user/lib/mapCountries";
import { Button } from "@/ui/components/button";
import { ChevronRight, surfaceStyles } from "@/ui/components/display";
import { InputError } from "@/ui/components/inputs";
import { Popover, PopoverClose, PopoverContent } from "@/ui/components/overlays";
import type { SelectedCountry } from "./TravelMapSvg";
import { TravelMapSvg } from "./TravelMapSvg";

interface TravelMapProps {
  destinations: UserDestination[];
}

export function TravelMap({ destinations }: TravelMapProps) {
  const t = useTranslations();
  const format = useFormatter();

  const [selected, setSelected] = useState<SelectedCountry | null>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const focusAfterClose = useRef<SVGPathElement | undefined>(undefined);

  const {
    data: boundaries,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["world-map-countries"],
    queryFn: ({ signal }) => loadMapCountries(signal),
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const countries = useMemo(() => buildCountrySummaries(destinations), [destinations]);

  const countryCodes = useMemo(() => countries.map(({ code }) => code), [countries]);

  const selectedSummary = countries.find(({ code }) => code === selected?.code);

  const handleCountrySelect = useCallback((country: SelectedCountry | null) => {
    if (country) setSelected(country);
    setPopoverOpen(country !== null);
  }, []);

  const metrics = [
    {
      label: t("mapCountriesLabel"),
      value: countries.length,
    },
    {
      label: t("mapTripsLabel"),
      value: new Set(destinations.map(({ planId }) => planId)).size,
    },
    {
      label: t("mapActivitiesLabel"),
      value: destinations.reduce((total, destination) => total + destination.activityCount, 0),
    },
  ];

  return (
    <section aria-labelledby="map-heading" className="min-w-0 space-y-4">
      <h2 id="map-heading" className="heading-section">
        {t("yourTravelMap")}
      </h2>

      <div className={surfaceStyles({ className: "p-4 sm:p-5" })}>
        <dl className="grid grid-cols-3 gap-3 border-b pb-5">
          {metrics.map(({ label, value }) => (
            <div key={label} className="flex min-w-0 flex-col-reverse gap-1">
              <dt className="wrap-anywhere text-sm/5 text-muted-foreground">{label}</dt>
              <dd className="wrap-anywhere text-2xl/tight font-semibold tracking-tight tabular-nums sm:text-4xl/tight">
                {format.number(value)}
              </dd>
            </div>
          ))}
        </dl>

        {isError ? (
          <div className="mt-5 flex min-h-40 flex-col items-center justify-center gap-3 p-4 text-center sm:aspect-1000/470">
            <InputError message={t("mapLoadFailed")} />

            <Button variant="ghost" disabled={isFetching} loading={isFetching} onClick={() => refetch()}>
              {t("tryAgain")}
            </Button>
          </div>
        ) : !boundaries ? (
          <div className="mt-5 aspect-1000/470 rounded-xl bg-muted motion-safe:animate-pulse" role="status">
            <span className="sr-only">{t("loadingMap")}</span>
          </div>
        ) : (
          <>
            <TravelMapSvg
              boundaries={boundaries}
              countryCodes={countryCodes}
              onCountrySelect={handleCountrySelect}
            />

            <Popover
              open={popoverOpen}
              onOpenChange={(open, details) => {
                if (!open && details.reason === "escape-key") {
                  focusAfterClose.current = selected?.trigger;
                }
                setPopoverOpen(open);
              }}
              onOpenChangeComplete={(open) => {
                if (open) return;
                focusAfterClose.current?.focus({ preventScroll: true });
                focusAfterClose.current = undefined;
              }}>
              {selected && (
                <PopoverContent
                  keepMounted
                  anchor={selected.anchor}
                  side="top"
                  sideOffset={8}
                  aria-labelledby="selected-country-heading"
                  className="w-64 space-y-3 rounded-lg p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 id="selected-country-heading" className="wrap-anywhere text-base/6 font-semibold">
                        {selected.name}
                      </h3>

                      <p className="text-xs text-muted-foreground">
                        {t(selectedSummary ? "mapOnYourMap" : "mapYetToExplore")}
                      </p>
                    </div>

                    <PopoverClose
                      render={<Button icon="X" variant="ghost" />}
                      aria-label={t("close")}
                      onClick={() => {
                        focusAfterClose.current = selected.trigger;
                      }}
                      className="size-8 min-h-8 min-w-8 shrink-0 p-0 text-muted-foreground focus-visible:-outline-offset-2"
                    />
                  </div>

                  {selectedSummary && (
                    <>
                      <dl className="grid grid-cols-2 gap-3">
                        <div className="flex flex-col-reverse gap-1">
                          <dt className="text-xs text-muted-foreground">{t("mapTripsLabel")}</dt>

                          <dd className="text-xl font-semibold tabular-nums">
                            {format.number(selectedSummary.tripCount)}
                          </dd>
                        </div>

                        <div className="flex flex-col-reverse gap-1">
                          <dt className="text-xs text-muted-foreground">{t("mapActivitiesLabel")}</dt>

                          <dd className="text-xl font-semibold tabular-nums">
                            {format.number(selectedSummary.activityCount)}
                          </dd>
                        </div>
                      </dl>

                      <ul className="max-h-40 divide-y overflow-y-auto overscroll-contain border-y">
                        {selectedSummary.trips.map((trip) => (
                          <li key={trip.id}>
                            <Link
                              href={`/p/${trip.id}`}
                              className="flex items-center justify-between gap-2 py-2 text-sm hover:underline focus-visible:outline-1 focus-visible:outline-ring">
                              <span className="min-w-0 wrap-anywhere">{trip.title}</span>

                              <ChevronRight
                                aria-hidden="true"
                                className="size-4 shrink-0 text-muted-foreground rtl:rotate-180"
                              />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}

                  <PopoverClose
                    render={
                      <CreateTripDialogTrigger
                        render={<Button icon="Plus" />}
                        id="create-trip-map-trigger"
                        payload={{
                          name: selected.name,
                          countryCode: selected.code,
                        }}
                      />
                    }>
                    {t("createTrip")}
                  </PopoverClose>
                </PopoverContent>
              )}
            </Popover>
          </>
        )}
      </div>
    </section>
  );
}
