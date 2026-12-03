"use client";

import type { LatLngExpression, LeafletMouseEvent } from "leaflet";
import L from "leaflet";
import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Tooltip as LeafletTooltip, MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import { getDefaultColor } from "@/features/activity/constants";
import type { Activity, DayPlan } from "@/features/activity/types";
import { Tooltip } from "@/ui/components/tooltip/Tooltip";
import { cn } from "@/ui/utils/cn";

const plannerTileUrl = "/api/tiles/voyager/{z}/{x}/{y}.png";
const tileAttribution =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>';

function getCssColor(cls?: string): string | undefined {
  if (!cls) return undefined;
  const match = cls.match(/^bg-\[(.+)\]$/);
  return match ? match[1] : cls;
}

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
  onActivitySelect: (activity: Activity, dayId: string) => void;
  highlightedDayId?: string | null;
  highlightedActivityId?: string | null;
  onDayHover?: (dayId: string | null) => void;
  className?: string;
}

export const MapView = React.memo(function MapView({
  days,
  destCoords,
  onActivitySelect,
  highlightedDayId,
  highlightedActivityId,
  onDayHover,
  className,
}: MapViewProps) {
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
  const defaultBg = getCssColor(getDefaultColor()) ?? "var(--color-0)";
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
  const visibleCoords =
    allCoords.length > 0
      ? allCoords
      : destCoords
        ? [[destCoords.lat, destCoords.lng] as [number, number]]
        : [];
  const center: LatLngExpression = allCoords[0] ?? (destCoords ? [destCoords.lat, destCoords.lng] : [0, 0]);

  return (
    <div className={cn("relative isolate w-full overflow-hidden", className ?? "h-full")}>
      <MapContainer
        ref={setMap}
        center={center}
        zoom={visibleCoords.length ? 13 : 2}
        zoomControl={false}
        zoomDelta={0.25}
        zoomSnap={0.25}
        wheelDebounceTime={100}
        wheelPxPerZoomLevel={240}
        style={{ width: "100%", height: "100%" }}
        aria-label={t("itineraryMap")}>
        <FitAllMarkers coords={visibleCoords} />
        <TileLayer url={plannerTileUrl} attribution={tileAttribution} maxZoom={20} />
        {dayPaths.map(({ day, dayIndex, activities, coords }) => (
          <React.Fragment key={day.id}>
            {coords.map((position, index) => {
              const activity = activities[index];
              const label = activity.title.trim() || t("untitledActivity");
              const background = getCssColor(activity.color) ?? defaultBg;
              const isDimmed = highlightedActivityId
                ? highlightedActivityId !== activity.id
                : highlightedDayId != null && highlightedDayId !== day.id;
              const image = activity.imageUrl?.trim()
                ? `<img src="${escapeAttribute(activity.imageUrl.trim())}" alt="" style="display: block; width: 100%; height: 100%; object-fit: cover; border-radius: 50%;" />`
                : "";
              const icon = L.divIcon({
                html: `<div style="position: relative; width: 40px; height: 40px; opacity: ${isDimmed ? 0.35 : 1}; transform: ${isDimmed ? "scale(0.9)" : "scale(1)"}; transition: opacity 120ms ease, transform 120ms ease; border: 2px solid ${background}; border-radius: 50%; overflow: visible; background: transparent; box-shadow: 0 1px 4px rgba(0,0,0,0.35);"><div style="width: 100%; height: 100%; border-radius: 50%; background: ${background};">${image}</div><span style="position: absolute; right: -3px; bottom: -3px; width: 16px; height: 16px; border: 2px solid var(--card); border-radius: 50%; background: var(--primary); color: var(--primary-foreground); font-size: 9px; line-height: 12px; text-align: center; font-weight: 700;">${dayIndex + 1}</span></div>`,
                className: "",
                iconSize: [40, 40],
                iconAnchor: [20, 20],
              });
              return (
                <Marker
                  key={`${activity.id}:${label}`}
                  title={label}
                  alt={label}
                  position={position}
                  icon={icon}
                  eventHandlers={{
                    click: () => onActivitySelect(activity, day.id),
                    mouseover: () => onDayHover?.(day.id),
                    mouseout: () => onDayHover?.(null),
                    contextmenu: (event: LeafletMouseEvent) => {
                      event.originalEvent.preventDefault();
                      onActivitySelect(activity, day.id);
                    },
                  }}>
                  <LeafletTooltip direction="top" offset={[0, -16]}>
                    {label}
                  </LeafletTooltip>
                </Marker>
              );
            })}
          </React.Fragment>
        ))}
      </MapContainer>
      {!allCoords.length && (
        <p className="pointer-events-none absolute inset-s-3 top-3 z-1000 max-w-[calc(100%-5rem)] rounded-md bg-card px-3 py-2 text-sm shadow-sm">
          {t("noMappedActivities")}
        </p>
      )}
      {map && (
        <div className="absolute top-3 inset-e-3 z-1000 grid overflow-hidden rounded-lg border bg-card shadow-sm">
          {(
            [
              ["zoomIn", Plus],
              ["zoomOut", Minus],
            ] as const
          ).map(([action, Icon]) => (
            <Tooltip key={action} content={t(action)} position="left">
              <button
                type="button"
                aria-label={t(action)}
                disabled={action === "zoomIn" ? zoom >= map.getMaxZoom() : zoom <= map.getMinZoom()}
                onClick={(event) => map[action]((map.options.zoomDelta ?? 1) * (event.shiftKey ? 3 : 1))}
                className="grid size-11 cursor-pointer place-items-center hover:bg-interactive-hover focus-visible:outline-2 focus-visible:-outline-offset-2 disabled:opacity-50">
                <Icon className="size-4" aria-hidden="true" />
              </button>
            </Tooltip>
          ))}
        </div>
      )}
    </div>
  );
});

MapView.displayName = "MapView";

export default MapView;
