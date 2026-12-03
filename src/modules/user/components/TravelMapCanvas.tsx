"use client";

import L from "leaflet";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { GeoJSON, MapContainer, useMap } from "react-leaflet";

import type { MapCountries } from "@/modules/user/lib/mapCountries";

const worldBounds = L.latLngBounds([-90, -180], [90, 180]);

export type SelectedCountry = {
  code: string;
  name: string;
  anchor: {
    contextElement: HTMLElement;
    getBoundingClientRect: () => DOMRect;
  };
};

interface TravelMapCanvasProps {
  boundaries: MapCountries;
  countryCodes: string[];
  onCountrySelect: (country: SelectedCountry | null) => void;
}

function fitWorld(map: L.Map) {
  map.setMinZoom(-4);
  map.fitBounds(worldBounds, {
    padding: [12, 12],
    animate: false,
  });
  map.setMinZoom(map.getZoom());
}

function CountryLayer({ boundaries, countryCodes, onCountrySelect }: TravelMapCanvasProps) {
  const map = useMap();
  const { resolvedTheme } = useTheme();
  const layerRef = useRef<L.GeoJSON>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Reapply Canvas colors when the theme changes.
  useEffect(() => {
    const palette = getComputedStyle(map.getContainer());
    const primary = palette.getPropertyValue("--primary").trim();
    const muted = palette.getPropertyValue("--muted").trim();
    const border = palette.getPropertyValue("--border").trim();
    const recorded = new Set(countryCodes);

    layerRef.current?.setStyle((feature) => {
      const code = feature?.properties["ISO3166-1-Alpha-2"]?.toLowerCase();

      return {
        color: border,
        weight: 0.7,
        fillColor: recorded.has(code) ? primary : muted,
        fillOpacity: 1,
      };
    });
  }, [map, countryCodes, resolvedTheme]);

  return (
    <GeoJSON
      ref={layerRef}
      data={boundaries}
      bubblingMouseEvents={false}
      onEachFeature={(feature, layer) => {
        const code = feature.properties["ISO3166-1-Alpha-2"]?.toLowerCase();

        const name = feature.properties.name;

        if (!code || !name) return;

        const tooltip = document.createElement("span");
        tooltip.textContent = name;

        layer.bindTooltip(tooltip, {
          sticky: true,
          direction: "top",
        });

        layer.on("click", (event: L.LeafletMouseEvent) => {
          layer.closeTooltip();

          const container = map.getContainer();
          const { x, y } = event.containerPoint;

          onCountrySelect({
            code,
            name,
            anchor: {
              contextElement: container,
              getBoundingClientRect: () => {
                const bounds = container.getBoundingClientRect();

                return new DOMRect(bounds.left + x, bounds.top + y, 0, 0);
              },
            },
          });
        });
      }}
    />
  );
}

export function TravelMapCanvas({ boundaries, countryCodes, onCountrySelect }: TravelMapCanvasProps) {
  const t = useTranslations();
  const [map, setMap] = useState<L.Map | null>(null);
  const [zoom, setZoom] = useState(0);

  const [renderer] = useState(() =>
    L.canvas({
      padding: 0.5,
      tolerance: 5,
    })
  );

  useEffect(() => {
    if (!map) return;

    const syncZoom = () => setZoom(map.getZoom());

    const reset = () => {
      fitWorld(map);
      syncZoom();
    };

    reset();

    map.on("resize", reset);
    map.on("zoomend", syncZoom);

    return () => {
      map.off("resize", reset);
      map.off("zoomend", syncZoom);
    };
  }, [map]);

  useEffect(() => {
    if (!map) return;

    const clearSelection = () => onCountrySelect(null);

    map.on("movestart zoomstart click", clearSelection);

    return () => {
      map.off("movestart zoomstart click", clearSelection);
    };
  }, [map, onCountrySelect]);

  return (
    <div className="relative isolate mt-4 h-80 overflow-hidden rounded-lg sm:h-100 lg:h-120">
      <MapContainer
        ref={setMap}
        aria-label={t("worldTravelMap")}
        renderer={renderer}
        preferCanvas
        fadeAnimation={false}
        crs={L.CRS.EPSG4326}
        center={[0, 0]}
        zoom={0}
        minZoom={-4}
        maxZoom={7}
        maxBounds={worldBounds}
        maxBoundsViscosity={1}
        worldCopyJump={false}
        attributionControl={false}
        zoomControl={false}
        scrollWheelZoom
        wheelDebounceTime={100}
        wheelPxPerZoomLevel={120}
        dragging
        touchZoom
        bounceAtZoomLimits={false}
        zoomSnap={0.25}
        zoomDelta={0.5}
        keyboard
        style={{
          width: "100%",
          height: "100%",
          backgroundColor: "var(--card)",
        }}>
        <CountryLayer boundaries={boundaries} countryCodes={countryCodes} onCountrySelect={onCountrySelect} />
      </MapContainer>

      <div className="absolute inset-s-3 top-3 z-1000 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-primary" />
          {t("mapOnYourMap")}
        </span>

        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-2.5 rounded-sm border bg-muted" />
          {t("mapYetToExplore")}
        </span>
      </div>

      {map && (
        <div className="absolute inset-e-3 top-3 z-1000 grid overflow-hidden rounded-lg border bg-card shadow-sm">
          <button
            type="button"
            aria-label={t("zoomIn")}
            disabled={zoom >= map.getMaxZoom()}
            onClick={() => map.zoomIn()}
            className="grid size-11 cursor-pointer place-items-center hover:bg-interactive-hover focus-visible:outline-2 focus-visible:-outline-offset-2 disabled:opacity-50">
            <Plus className="size-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={t("zoomOut")}
            disabled={zoom <= map.getMinZoom()}
            onClick={() => map.zoomOut()}
            className="grid size-11 cursor-pointer place-items-center border-t hover:bg-interactive-hover focus-visible:outline-2 focus-visible:-outline-offset-2 disabled:opacity-50">
            <Minus className="size-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={t("mapReset")}
            onClick={() => {
              onCountrySelect(null);
              fitWorld(map);
              setZoom(map.getZoom());
            }}
            className="grid size-11 cursor-pointer place-items-center border-t hover:bg-interactive-hover focus-visible:outline-2 focus-visible:-outline-offset-2">
            <RotateCcw className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
