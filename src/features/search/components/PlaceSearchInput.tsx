"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { useState } from "react";
import type { Coordinates } from "@/lib/coordinates";
import { Spinner } from "@/ui/components/display";
import { inputStyles } from "@/ui/components/inputs";
import { popupStyles } from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";
import { usePlaceSuggestions } from "../hooks/usePlaceSuggestions";
import { labelOfKind } from "../lib/placeKinds";
import type { AutocompletePlace, PlaceSearch } from "../types";
import { MIN_SEARCH_LENGTH } from "../types";
import { PlacePhoto } from "./PlacePhoto";

type Props = Omit<ComponentProps<"input">, "value" | "onChange"> & {
  source: PlaceSearch;
  value: string;
  onChange: (value: string | AutocompletePlace) => void;
  /** Places near this point come first. */
  near?: Coordinates | null;
};

export function PlaceSearchInput({ source, value, onChange, near, className, ...inputProps }: Props) {
  const t = useTranslations();
  const [requested, setRequested] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const searchable = query !== null && query.length >= MIN_SEARCH_LENGTH;
  const open = requested && searchable;
  const { data, isError } = usePlaceSuggestions(source, searchable ? query : "", near);
  const busy = open && !data && !isError;
  // A column of equal pins would say nothing.
  const hasPhotos = data?.some(({ imageUrl }) => imageUrl) ?? false;
  return (
    <Autocomplete.Root
      value={value}
      open={open}
      onOpenChange={(next) => {
        if (next) setQuery((current) => current ?? value.trim());
        setRequested(next);
      }}
      onValueChange={(next, details) => {
        if (details.reason === "input-change" || details.reason === "input-clear") {
          setQuery(next.trim());
          onChange(next);
        }
      }}
      openOnInputClick
      items={data ?? []}
      filter={null}
      itemToStringValue={(place) => place.name}>
      <Autocomplete.Input
        {...inputProps}
        autoComplete="off"
        aria-busy={busy}
        className={cn(inputStyles, className)}
      />
      <Autocomplete.Portal>
        <Autocomplete.Positioner sideOffset={4} className="z-60 w-(--anchor-width) max-w-(--available-width)">
          <Autocomplete.Popup
            className={popupStyles({ placement: "anchored", width: "anchor", padding: "menu" })}>
            {isError ? (
              <Autocomplete.Status className="block px-3 py-2">
                {t(source === "search" ? "failedToLoadSuggestions" : "failedToLoadLocations")}
              </Autocomplete.Status>
            ) : busy ? (
              <Autocomplete.Status className="flex items-center gap-2 px-3 py-2 text-muted-foreground">
                <Spinner className="size-4" />
                {t("loadingDefault")}
              </Autocomplete.Status>
            ) : !data?.length ? (
              <Autocomplete.Status className="block px-3 py-2">
                {t(source === "search" ? "noPlacesFound" : "noSuggestionsFound")}
              </Autocomplete.Status>
            ) : null}
            <Autocomplete.List>
              {(place) => (
                <Autocomplete.Item
                  key={place.placeId ?? `${place.name}:${place.latitude}:${place.longitude}`}
                  value={place}
                  onClick={() => onChange(place)}
                  className="flex min-h-9 cursor-pointer items-center gap-3 rounded-sm px-3 py-2 wrap-anywhere data-highlighted:bg-interactive-hover data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring">
                  {hasPhotos && <PlacePhoto src={place.imageUrl} />}
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span>{place.name}</span>
                    {source === "search" && <PlaceSummary place={place} />}
                  </span>
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}

/** What the place is and where, so that the traveler can tell two of the same name apart. */
export function PlaceSummary({ place: { kind, summary, area } }: { place: AutocompletePlace }) {
  const t = useTranslations();
  const text = [summary ?? (kind && t(labelOfKind(kind))), area].filter(Boolean).join(" · ");
  if (!text) return null;
  return <span className="line-clamp-2 text-xs text-muted-foreground first-letter:uppercase">{text}</span>;
}
