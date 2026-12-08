"use client";

import type { LatLngExpression, LeafletMouseEvent } from "leaflet";
import L from "leaflet";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Tooltip as LeafletTooltip, MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import type { DayPlan } from "@/features/activity/types";
import { IconButton } from "@/ui/components/button";
import { surfaceStyles } from "@/ui/components/display";
import { cn } from "@/ui/utils/cn";

import { activityDialogHandle } from "../components/ActivityDialog";
import styles from "./MapView.module.css";

const plannerTileUrl = "/api/tiles/voyager/{z}/{x}/{y}.png";
const tileAttribution =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>';

function escapeAttribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function FitAllMarkers({ coords }: { coords: LatLngExpression[] }) {
  const map = useMap();
  const previousCoords = useRef<LatLngExpression[] | null>(null);

  useEffect(() => {
    if (coords.length === 0) return;
    const unchanged =
      previousCoords.current?.length === coords.length &&
      previousCoords.current.every((coord, index) => L.latLng(coord).equals(L.latLng(coords[index])));
    if (!unchanged) {
      map.fitBounds(L.latLngBounds(coords), { padding: [50, 50], maxZoom: 13 });
      previousCoords.current = coords;
    }
  }, [coords, map]);

  return null;
}

interface MapViewProps {
  days: DayPlan[];
  destCoords: { lat: number; lng: number } | null;
  className?: string;
  children?: ReactNode;
}

export const MapView = React.memo(function MapView({ days, destCoords, className, children }: MapViewProps) {
  const t = useTranslations();
  const [map, setMap] = useState<L.Map | null>(null);
  const [zoom, setZoom] = useState(0);
  useEffect(() => {
    if (!map) return;
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(map.getContainer());
    const syncZoom = () => setZoom(map.getZoom());
    syncZoom();
    map.on("zoomend", syncZoom);
    return () => {
      resize.disconnect();
      map.off("zoomend", syncZoom);
    };
  }, [map]);
  const dayPaths = useMemo(
    () =>
      days.flatMap((day, dayIndex) => {
        const activities = day.activities.filter(
          (activity) => activity.latitude != null && activity.longitude != null
        );
        if (activities.length === 0) return [];
        return [
          {
            day,
            dayIndex,
            activities,
            coords: activities.map(
              (activity) => [Number(activity.latitude), Number(activity.longitude)] as [number, number]
            ),
          },
        ];
      }),
    [days]
  );

  const allCoords = dayPaths.flatMap((path) => path.coords);
  const visibleCoords: LatLngExpression[] = destCoords
    ? [...allCoords, [destCoords.lat, destCoords.lng]]
    : allCoords;
  const center = visibleCoords[0] ?? [0, 0];

  return (
    <section
      aria-label={t("itineraryMap")}
      className={cn("relative isolate w-full overflow-hidden", className ?? "h-full")}>
      <MapContainer
        ref={setMap}
        center={center}
        zoom={visibleCoords.length ? 13 : 2}
        zoomControl={false}
        zoomDelta={0.25}
        zoomSnap={0.25}
        wheelDebounceTime={100}
        wheelPxPerZoomLevel={240}
        className={styles.map}>
        <FitAllMarkers coords={visibleCoords} />
        <TileLayer url={plannerTileUrl} attribution={tileAttribution} maxZoom={20} />
        {dayPaths.map(({ day, dayIndex, activities, coords }) => (
          <React.Fragment key={day.id}>
            {coords.map((position, index) => {
              const activity = activities[index];
              const label = activity.title.trim() || t("untitledActivity");
              const dayNumber = dayIndex + 1;
              const markerLabel = `${label} · ${t("day")} ${dayNumber}`;
              const background = "var(--primary)";
              const image = activity.imageUrl?.trim()
                ? `<img src="${escapeAttribute(activity.imageUrl.trim())}" alt="" style="display: block; width: 100%; height: 100%; object-fit: cover; border-radius: var(--radius-full);" />`
                : "";
              const icon = L.divIcon({
                html: `<div style="position: relative; width: 40px; height: 40px; border: 2px solid ${background}; border-radius: var(--radius-full); overflow: visible; background: transparent; box-shadow: 0 1px 4px rgba(0,0,0,0.35);"><div style="width: 100%; height: 100%; border-radius: var(--radius-full); background: ${background};">${image}</div><span aria-hidden="true" class="absolute -inset-e-1 -bottom-1 grid min-w-5 place-items-center rounded-full border-2 border-card bg-primary px-0.5 font-sans text-xs/4 font-semibold text-primary-foreground tabular-nums">${dayNumber}</span></div>`,
                className: "",
                iconSize: [40, 40],
                iconAnchor: [20, 20],
              });
              return (
                <Marker
                  key={`${activity.id}:${markerLabel}`}
                  title={markerLabel}
                  alt={markerLabel}
                  position={position}
                  icon={icon}
                  eventHandlers={{
                    click: () => activityDialogHandle.openWithPayload({ activityId: activity.id }),
                    contextmenu: (event: LeafletMouseEvent) => {
                      event.originalEvent.preventDefault();
                      activityDialogHandle.openWithPayload({ activityId: activity.id });
                    },
                  }}>
                  <LeafletTooltip className="font-sans text-xs/4" direction="top" offset={[0, -16]}>
                    {markerLabel}
                  </LeafletTooltip>
                </Marker>
              );
            })}
          </React.Fragment>
        ))}
      </MapContainer>
      {(children || !allCoords.length) && (
        <div className="pointer-events-none absolute inset-s-[calc(var(--itinerary-offset,0px)+0.75rem)] inset-e-17 top-3 z-1000 flex flex-wrap items-start gap-2">
          {children && <div className="pointer-events-auto">{children}</div>}
          {!allCoords.length && (
            <p className="min-w-0 rounded-sm bg-card px-3 py-2 text-sm shadow-sm">
              {t("noMappedActivities")}
            </p>
          )}
        </div>
      )}
      {map && (
        <div
          className={surfaceStyles({
            elevation: "raised",
            className: "absolute top-3 inset-e-3 z-1000 grid overflow-hidden",
          })}>
          {(
            [
              ["zoomIn", "Plus"],
              ["zoomOut", "Minus"],
            ] as const
          ).map(([action, icon]) => (
            <IconButton
              icon={icon}
              key={action}
              position="left"
              type="button"
              label={t(action)}
              disabled={action === "zoomIn" ? zoom >= map.getMaxZoom() : zoom <= map.getMinZoom()}
              onClick={(event) => map[action]((map.options.zoomDelta ?? 1) * (event.shiftKey ? 3 : 1))}
              className="size-11 rounded-none"
            />
          ))}
        </div>
      )}
    </section>
  );
});

MapView.displayName = "MapView";

export default MapView;
