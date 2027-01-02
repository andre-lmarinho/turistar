"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo, useRef, useState } from "react";

import type { UserDestination } from "@/features/plan/types";
import { planPath } from "@/lib/urls/paths";
import { CreateTripDialogTrigger } from "@/modules/dashboard/components/CreateTripDialog";
import { buildCountrySummaries } from "@/modules/dashboard/lib/dashboardModel";
import { Button, buttonStyles } from "@/ui/components/button";
import { ChevronRight, surfaceStyles } from "@/ui/components/display";
import { InputError } from "@/ui/components/inputs";
import { Popover, PopoverClose, PopoverContent } from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";
import { loadMapCountries } from "./mapCountries";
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

      <div
        className={surfaceStyles({
          className: cn(
            "p-4 sm:p-5",
            destinations.length > 0 && "lg:grid lg:grid-cols-[10rem_minmax(0,1fr)]"
          ),
        })}>
        {destinations.length > 0 ? (
          <dl className="grid grid-cols-3 gap-3 lg:grid-cols-1 lg:content-start lg:gap-7 lg:p-2">
            {metrics.map(({ label, value }) => (
              <div key={label} className="flex min-w-0 flex-col-reverse gap-1">
                <dt className="wrap-anywhere text-sm/5 text-muted-foreground">{label}</dt>
                <dd className="wrap-anywhere text-2xl/tight font-semibold tracking-tight tabular-nums sm:text-4xl/tight">
                  {format.number(value)}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}

        {isError ? (
          <div className="mt-5 lg:mt-0 flex min-h-40 flex-col items-center justify-center gap-3 p-4 text-center sm:aspect-1000/425">
            <InputError message={t("mapLoadFailed")} />

            <Button variant="ghost" loading={isFetching} onClick={() => refetch()}>
              {t("tryAgain")}
            </Button>
          </div>
        ) : !boundaries ? (
          <div
            className="mt-5 lg:mt-0 aspect-1000/425 rounded-xl bg-muted motion-safe:animate-pulse"
            role="status">
            <span className="sr-only">{t("loadingMap")}</span>
          </div>
        ) : (
          <div className="min-w-0">
            <TravelMapSvg
              boundaries={boundaries}
              countryCodes={countryCodes}
              onCountrySelect={handleCountrySelect}
            />

            <Popover
              open={popoverOpen}
              onOpenChange={(open, details) => {
                if (!open && (details.reason === "escape-key" || details.reason === "close-press")) {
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
                  title={selected.name}
                  anchor={selected.anchor}
                  side="top"
                  className="w-64 space-y-3 rounded-lg p-3">
                  {selectedSummary && (
                    <>
                      <dl className="grid grid-cols-2 gap-3">
                        <div className="flex flex-col-reverse gap-1">
                          <dt className="text-xs text-muted-foreground">{t("mapTripsLabel")}</dt>

                          <dd className="text-xl font-semibold tabular-nums">
                            {format.number(selectedSummary.trips.length)}
                          </dd>
                        </div>

                        <div className="flex flex-col-reverse gap-1">
                          <dt className="text-xs text-muted-foreground">{t("mapActivitiesLabel")}</dt>

                          <dd className="text-xl font-semibold tabular-nums">
                            {format.number(selectedSummary.activityCount)}
                          </dd>
                        </div>
                      </dl>

                      <ul className="max-h-40 divide-y overflow-y-auto overscroll-contain border-y py-2">
                        {selectedSummary.trips.map((trip) => (
                          <li key={trip.id}>
                            <Link
                              href={planPath(trip.id)}
                              className={cn(buttonStyles({ variant: "ghost" }), "w-full justify-between")}>
                              {trip.title}

                              <ChevronRight
                                aria-hidden="true"
                                className="size-4 shrink-0 text-muted-foreground"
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
                          country: selected.code,
                        }}
                      />
                    }>
                    {t("createTrip")}
                  </PopoverClose>
                </PopoverContent>
              )}
            </Popover>
          </div>
        )}
      </div>
    </section>
  );
}
