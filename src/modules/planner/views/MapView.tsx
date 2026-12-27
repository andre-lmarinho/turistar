"use client";

import type { LatLngExpression } from "leaflet";
import L from "leaflet";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Tooltip as LeafletTooltip, MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import { isStay, type Stay, staysOn } from "@/features/activity/lib/stays";
import type { Activity, DayPlan } from "@/features/activity/types";
import { type Coordinates, coordinatesOf } from "@/lib/coordinates";
import { IconButton } from "@/ui/components/button";
import { surfaceStyles } from "@/ui/components/display";

import { activityDialogHandle } from "../components/ActivityDialog";
import { activityImage } from "../lib/activityImage";
import styles from "./MapView.module.css";

const tileAttribution =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>';

function escapeAttribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/** The same icons that the itinerary shows: a pin for an activity without a photo, and a hotel for a stay. */
const drawIcon = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--primary-foreground)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const pinIcon = drawIcon(
  '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>'
);
const stayIcon = drawIcon(
  '<path d="M10 22v-6.57M12 11h.01M12 7h.01M14 15.43V22M15 16a5 5 0 0 0-6 0M16 11h.01M16 7h.01M8 11h.01M8 7h.01"/><rect x="4" y="2" width="16" height="20" rx="2"/>'
);

type MappedActivity = Activity & Coordinates;
const isMapped = (activity: Activity): activity is MappedActivity => coordinatesOf(activity) !== null;
const position = ({ latitude, longitude }: Coordinates): [number, number] => [latitude, longitude];

type ActivityMarkerProps = {
  activity: MappedActivity;
  label: string;
  badge?: string;
  /** Ideas are smaller and stay behind what has a day. */
  isIdea?: boolean;
  /** Whether a click opens the activity. */
  opens: boolean;
};

function ActivityMarker({ activity, label, badge, isIdea = false, opens }: ActivityMarkerProps) {
  // A photo would hide which one is the hotel.
  const src = isStay(activity) ? undefined : activityImage(activity).src;
  const emptyIcon = isStay(activity) ? stayIcon : pinIcon;
  const size = isIdea ? 28 : 40;
  const color = isIdea ? "var(--muted-foreground)" : "var(--primary)";
  const image = src
    ? `<img src="${escapeAttribute(src)}" alt="" style="display: block; width: 100%; height: 100%; object-fit: cover; border-radius: var(--radius-full);" />`
    : emptyIcon;
  const icon = L.divIcon({
    html: `<div style="position: relative; width: ${size}px; height: ${size}px; border: 2px solid ${color}; border-radius: var(--radius-full); overflow: visible; background: transparent; box-shadow: 0 1px 4px rgba(0,0,0,0.35);"><div style="display: grid; place-items: center; width: 100%; height: 100%; border-radius: var(--radius-full); background: ${color};">${image}</div>${badge ? `<span aria-hidden="true" class="absolute left-full -bottom-1 grid min-w-5 -translate-x-1/2 place-items-center rounded-full border-2 border-card bg-primary px-1 font-sans text-xs/4 font-semibold text-primary-foreground tabular-nums">${escapeAttribute(badge)}</span>` : ""}</div>`,
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });

  return (
    <Marker
      // Leaflet reads the title and the alt text only once.
      key={label}
      title={label}
      alt={label}
      position={position(activity)}
      icon={icon}
      zIndexOffset={isIdea ? -1000 : 0}
      eventHandlers={
        opens ? { click: () => activityDialogHandle.openWithPayload({ activityId: activity.id }) } : undefined
      }>
      <LeafletTooltip className="font-sans text-xs/4" direction="top" offset={[0, 4 - size / 2]}>
        {label}
      </LeafletTooltip>
    </Marker>
  );
}

function FitAllMarkers({
  coords,
  coveredById,
  maxZoom,
}: {
  coords: LatLngExpression[];
  coveredById?: string;
  maxZoom: number;
}) {
  const map = useMap();
  const previousCoords = useRef<LatLngExpression[] | null>(null);

  // biome-ignore lint/plugin/no-use-effect: fits the Leaflet map to the markers.
  useEffect(() => {
    if (coords.length === 0) return;
    const unchanged =
      previousCoords.current?.length === coords.length &&
      previousCoords.current.every((coord, index) => L.latLng(coord).equals(L.latLng(coords[index])));
    if (!unchanged) {
      const panel = coveredById ? document.getElementById(coveredById) : null;
      const covered = panel ? panel.offsetLeft + panel.offsetWidth : 0;
      map.fitBounds(L.latLngBounds(coords), {
        paddingTopLeft: [covered + 50, 50],
        paddingBottomRight: [50, 50],
        maxZoom,
        animate: false,
      });
      previousCoords.current = coords;
    }
  }, [coords, coveredById, map, maxZoom]);

  return null;
}

const NO_IDEAS: Activity[] = [];
const NO_STAYS: Stay[] = [];

interface MapViewProps {
  days: DayPlan[];
  /** Show on every day, because one can fit near what is planned. */
  ideas?: Activity[];
  stays?: Stay[];
  destCoords: Coordinates | null;
  /** `IDEAS_ID` shows only the ideas. Null shows every day. */
  selectedDayId?: string | null;
  /** ID of a panel that covers the start of the map. */
  coveredById?: string;
  /** Lets a visitor without an account load the map of a shared trip. Its places do not open. */
  inviteToken?: string;
}

export const MapView = React.memo(function MapView({
  days,
  ideas = NO_IDEAS,
  stays = NO_STAYS,
  destCoords,
  selectedDayId = null,
  coveredById,
  inviteToken,
}: MapViewProps) {
  const t = useTranslations();
  const { resolvedTheme } = useTheme();
  const tileStyle = resolvedTheme === "dark" ? "dark_all" : "voyager";
  const [map, setMap] = useState<L.Map | null>(null);
  const [zoom, setZoom] = useState(0);
  // On a phone the invite page scrolls, and a map that pans would catch the finger.
  const fixed = inviteToken !== undefined && L.Browser.mobile;
  const attachMap = useCallback((instance: L.Map | null) => {
    setMap(instance);
    if (!instance) return;
    const resize = new ResizeObserver(() => instance.invalidateSize());
    resize.observe(instance.getContainer());
    const syncZoom = () => setZoom(instance.getZoom());
    syncZoom();
    instance.on("zoomend", syncZoom);
    return () => {
      resize.disconnect();
      instance.off("zoomend", syncZoom);
    };
  }, []);
  const dayPaths = useMemo(
    () =>
      days.flatMap((day, dayIndex) => {
        if (selectedDayId !== null && day.id !== selectedDayId) return [];
        const activities = day.activities.filter(isMapped);
        if (activities.length === 0) return [];
        return [
          {
            day,
            dayIndex,
            activities,
          },
        ];
      }),
    [days, selectedDayId]
  );

  const mappedIdeas = ideas.filter(isMapped);
  const mappedStays = (selectedDayId === null ? stays : staysOn(stays, selectedDayId))
    .map(({ activity }) => activity)
    .filter(isMapped);
  const dayCoords = [...dayPaths.flatMap(({ activities }) => activities), ...mappedStays].map(position);
  // One day frames its own places. Ideas are part of the whole trip.
  const allCoords =
    selectedDayId === null || !dayCoords.length ? [...dayCoords, ...mappedIdeas.map(position)] : dayCoords;
  const visibleCoords: LatLngExpression[] =
    allCoords.length === 0 && destCoords ? [position(destCoords)] : allCoords;
  const center = visibleCoords[0] ?? [0, 0];

  return (
    <section aria-label={t("itineraryMap")} className="relative isolate h-full w-full overflow-hidden">
      <MapContainer
        ref={attachMap}
        center={center}
        zoom={visibleCoords.length ? 13 : 2}
        zoomControl={false}
        dragging={!fixed}
        zoomDelta={0.25}
        zoomSnap={0.25}
        wheelDebounceTime={100}
        wheelPxPerZoomLevel={240}
        className={styles.map}>
        <FitAllMarkers
          coords={visibleCoords}
          coveredById={coveredById}
          maxZoom={allCoords.length ? 15 : 13}
        />
        {/* The key remounts the layer: Leaflet redraws a changed URL at a fractional zoom, which has no tiles. */}
        <TileLayer
          key={tileStyle}
          url={`/api/tiles/${tileStyle}/{z}/{x}/{y}.png${inviteToken ? `?invite=${inviteToken}` : ""}`}
          attribution={tileAttribution}
          maxZoom={20}
        />
        {dayPaths.map(({ day, dayIndex, activities }) => (
          <React.Fragment key={day.id}>
            {activities.map((activity) => (
              <ActivityMarker
                key={activity.id}
                activity={activity}
                label={`${activity.title} · ${t("day")} ${dayIndex + 1}`}
                // One day shows when each place comes. All days show which day it belongs to.
                badge={selectedDayId === null ? String(dayIndex + 1) : activity.startTime}
                opens={!inviteToken}
              />
            ))}
          </React.Fragment>
        ))}
        {mappedStays.map((stay) => (
          <ActivityMarker key={stay.id} activity={stay} label={`${stay.title} · ${t("stay")}`} opens />
        ))}
        {mappedIdeas.map((idea) => (
          <ActivityMarker
            key={idea.id}
            activity={idea}
            label={`${idea.title} · ${t("ideas")}`}
            isIdea
            opens
          />
        ))}
      </MapContainer>
      {!allCoords.length && (
        <div className="pointer-events-none absolute inset-e-17 top-3 z-1000">
          <p className="min-w-0 rounded-sm bg-card px-3 py-2 text-sm shadow-sm">{t("noMappedActivities")}</p>
        </div>
      )}
      {map && !fixed && (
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
              className="rounded-none"
            />
          ))}
        </div>
      )}
    </section>
  );
});
