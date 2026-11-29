"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";

import type { UserDestination } from "@/features/plan/repositories/PlanRepository";
import { CreateTripDialogTrigger } from "@/modules/user/components/CreateTripDialog";
import { buildCountrySummaries } from "@/modules/user/lib/dashboardModel";
import { loadMapCountries } from "@/modules/user/lib/mapCountries";
import { buttonVariants } from "@/ui/components/button";
import { ChevronRight, Plus, X } from "@/ui/components/icon";
import { Popover, PopoverClose, PopoverContent } from "@/ui/components/popover";
import { cn } from "@/ui/utils/cn";

import type { SelectedCountry } from "./TravelMapCanvas";

const TravelMapCanvas = dynamic(() => import("./TravelMapCanvas").then((mod) => mod.TravelMapCanvas), {
  ssr: false,
  loading: () => <div className="h-80 rounded-lg bg-muted motion-safe:animate-pulse sm:h-100 lg:h-120" />,
});

interface TravelMapProps {
  destinations: UserDestination[];
}

export function TravelMap({ destinations }: TravelMapProps) {
  const t = useTranslations();
  const format = useFormatter();

  const [selected, setSelected] = useState<SelectedCountry | null>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);

  const {
    data: boundaries,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["world-map-geojson"],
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
      <h2 id="map-heading" className="text-xl font-semibold tracking-tight">
        {t("yourTravelMap")}
      </h2>

      <div className="rounded-xl border bg-card p-4 sm:p-5">
        <dl className="grid grid-cols-3 gap-3 border-b pb-5">
          {metrics.map(({ label, value }) => (
            <div key={label} className="flex min-w-0 flex-col-reverse gap-1">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
                {format.number(value)}
              </dd>
            </div>
          ))}
        </dl>

        {isError ? (
          <div className="flex h-80 flex-col items-center justify-center gap-3 p-6 text-center sm:h-100 lg:h-120">
            <p className="text-sm text-muted-foreground" role="alert">
              {t("mapLoadFailed")}
            </p>

            <button
              type="button"
              className="min-h-11 cursor-pointer rounded-md border px-4 py-2 text-sm hover:bg-interactive-hover focus-visible:outline-2 focus-visible:outline-ring"
              onClick={() => refetch()}>
              {t("tryAgain")}
            </button>
          </div>
        ) : !boundaries ? (
          <div
            className="mt-5 h-80 rounded-lg bg-muted motion-safe:animate-pulse sm:h-100 lg:h-120"
            role="status">
            <span className="sr-only">{t("loadingMap")}</span>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-4 pt-4">
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-2">
                  <span aria-hidden="true" className="size-2.5 rounded-sm bg-primary" />
                  {t("mapOnYourMap")}
                </span>

                <span className="flex items-center gap-2">
                  <span aria-hidden="true" className="size-2.5 rounded-sm border bg-muted" />
                  {t("mapYetToExplore")}
                </span>
              </div>

              <TravelMapCanvas
                boundaries={boundaries}
                countryCodes={countryCodes}
                onCountrySelect={handleCountrySelect}
              />
            </div>

            <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
              {selected && (
                <PopoverContent
                  keepMounted
                  anchor={selected.anchor}
                  side="top"
                  sideOffset={8}
                  aria-labelledby="selected-country-heading"
                  className="w-64 space-y-3 rounded-xl p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 id="selected-country-heading" className="wrap-break-word text-base font-semibold">
                        {selected.name}
                      </h3>

                      <p className="text-xs text-muted-foreground">
                        {t(selectedSummary ? "mapOnYourMap" : "mapYetToExplore")}
                      </p>
                    </div>

                    <PopoverClose
                      type="button"
                      aria-label={t("close")}
                      className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-interactive-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                      <X className="size-4" aria-hidden="true" />
                    </PopoverClose>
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
                              className="flex min-h-11 items-center justify-between gap-2 py-2 text-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                              <span className="wrap-break-word">{trip.title}</span>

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
                        id="create-trip-map-trigger"
                        payload={{
                          name: selected.name,
                          countryCode: selected.code,
                        }}
                      />
                    }
                    className={cn(buttonVariants(), "w-full")}>
                    <Plus className="size-4 shrink-0" aria-hidden="true" />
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
