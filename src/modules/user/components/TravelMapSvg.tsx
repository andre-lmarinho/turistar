// biome-ignore-all lint/a11y/useSemanticElements: SVG path controls keep geographic hit areas and keyboard support.

"use client";

import { Minus, Plus, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import type { SyntheticEvent } from "react";
import { useRef, useState } from "react";

import type { MapCountries } from "@/modules/user/lib/mapCountries";

export type SelectedCountry = {
  code: string;
  name: string;
  anchor: {
    contextElement: HTMLElement;
    getBoundingClientRect: () => DOMRect;
  };
};

interface TravelMapSvgProps {
  boundaries: MapCountries;
  countryCodes: string[];
  onCountrySelect: (country: SelectedCountry | null) => void;
}
export function TravelMapSvg({ boundaries, countryCodes, onCountrySelect }: TravelMapSvgProps) {
  const t = useTranslations();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const recorded = new Set(countryCodes);
  const transform = `translate(${500 * (1 - zoom) + pan.x} ${230 * (1 - zoom) + pan.y}) scale(${zoom})`;

  function selectCountry(country: (typeof boundaries)[number], event: SyntheticEvent<SVGPathElement>) {
    const element = event.currentTarget;
    const container = containerRef.current;
    if (!container) return;
    onCountrySelect({
      code: country.code,
      name: country.name,
      anchor: {
        contextElement: container,
        getBoundingClientRect: () => element.getBoundingClientRect(),
      },
    });
  }

  return (
    <div ref={containerRef} className="relative isolate mt-2 overflow-hidden rounded-lg bg-card">
      <svg
        role="group"
        aria-label={t("worldTravelMap")}
        viewBox="0 -5 1000 470"
        preserveAspectRatio="xMidYMid meet"
        className="mx-auto block h-auto w-full max-w-240 touch-none"
        onPointerDown={(event) => {
          if (event.button !== 0 || zoom <= 1) return;
          drag.current = { x: event.clientX, y: event.clientY, moved: false };
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          const dx = event.clientX - drag.current.x;
          const dy = event.clientY - drag.current.y;
          if (!drag.current.moved && Math.abs(dx) + Math.abs(dy) > 4) {
            drag.current.moved = true;
            event.currentTarget.setPointerCapture(event.pointerId);
          }
          if (!drag.current.moved) return;
          drag.current.x = event.clientX;
          drag.current.y = event.clientY;
          setPan((current) => ({
            x: Math.max(-450, Math.min(450, current.x + (dx * 1000) / bounds.width)),
            y: Math.max(-220, Math.min(220, current.y + (dy * 470) / bounds.height)),
          }));
        }}
        onPointerUp={(event) => {
          suppressClick.current = drag.current?.moved ?? false;
          if (suppressClick.current) onCountrySelect(null);
          drag.current = null;
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}>
        <g transform={transform}>
          {boundaries.map((country) => (
            <path
              key={`${country.code}-${country.name}`}
              d={country.path}
              fill={recorded.has(country.code) ? "var(--primary)" : "var(--muted)"}
              stroke="var(--border)"
              strokeWidth="0.7"
              vectorEffect="non-scaling-stroke"
              tabIndex={0}
              role="button"
              aria-label={country.name}
              onFocus={(event) => {
                const element = event.currentTarget;
                const container = containerRef.current;
                if (!container) return;
                onCountrySelect({
                  code: country.code,
                  name: country.name,
                  anchor: {
                    contextElement: container,
                    getBoundingClientRect: () => element.getBoundingClientRect(),
                  },
                });
              }}
              onClick={(event) => {
                if (suppressClick.current) {
                  suppressClick.current = false;
                  return;
                }
                selectCountry(country, event);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  selectCountry(country, event);
                }
              }}
              className="cursor-pointer outline-none transition-colors motion-reduce:transition-none hover:brightness-90 focus-visible:stroke-foreground focus-visible:stroke-[1.5]">
              <title>{country.name}</title>
            </path>
          ))}
        </g>
      </svg>

      <div className="pointer-events-none absolute inset-s-3 top-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-primary" />
          {t("mapOnYourMap")}
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-2.5 rounded-sm border bg-muted" />
          {t("mapYetToExplore")}
        </span>
      </div>

      <div className="absolute inset-e-3 top-3 grid overflow-hidden rounded-lg border bg-card shadow-sm">
        <button
          type="button"
          aria-label={t("zoomIn")}
          disabled={zoom >= 4}
          onClick={() => setZoom((value) => Math.min(4, value * 1.4))}
          className="grid size-11 cursor-pointer place-items-center hover:bg-interactive-hover focus-visible:outline-2 focus-visible:-outline-offset-2 disabled:opacity-50">
          <Plus className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={t("zoomOut")}
          disabled={zoom <= 1}
          onClick={() => {
            const nextZoom = Math.max(1, zoom / 1.4);
            setZoom(nextZoom);
            if (nextZoom === 1) setPan({ x: 0, y: 0 });
          }}
          className="grid size-11 cursor-pointer place-items-center border-t hover:bg-interactive-hover focus-visible:outline-2 focus-visible:-outline-offset-2 disabled:opacity-50">
          <Minus className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={t("mapReset")}
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
            onCountrySelect(null);
          }}
          className="grid size-11 cursor-pointer place-items-center border-t hover:bg-interactive-hover focus-visible:outline-2 focus-visible:-outline-offset-2">
          <RotateCcw className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
