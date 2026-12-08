"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { useState } from "react";
import { Spinner } from "@/ui/components/display";
import { inputStyles } from "@/ui/components/inputs";
import { popupStyles } from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";
import { usePlaceSuggestions } from "../hooks/usePlaceSuggestions";
import type { AutocompletePlace, PlaceSearch } from "../types";
import { MIN_SEARCH_LENGTH } from "../types";

type Props = Omit<ComponentProps<"input">, "value" | "onChange"> & {
  source: PlaceSearch;
  value: string;
  onChange: (value: string | AutocompletePlace) => void;
  latitude?: number;
  longitude?: number;
};

export function PlaceSearchInput({
  source,
  value,
  onChange,
  latitude,
  longitude,
  className,
  ...inputProps
}: Props) {
  const t = useTranslations();
  const [requested, setRequested] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const searchable = query !== null && query.length >= MIN_SEARCH_LENGTH;
  const open = requested && searchable;
  const { data, isError } = usePlaceSuggestions(source, searchable ? query : "", latitude, longitude);
  const busy = open && !data && !isError;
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
        className={cn(inputStyles(), className)}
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
              <Autocomplete.Status className="block px-3 py-2">{t("noSuggestionsFound")}</Autocomplete.Status>
            ) : null}
            <Autocomplete.List>
              {(place) => (
                <Autocomplete.Item
                  key={place.placeId ?? `${place.name}:${place.latitude}:${place.longitude}`}
                  value={place}
                  onClick={() => onChange(place)}
                  className="flex min-h-9 cursor-pointer flex-col justify-center gap-0.5 rounded-sm px-3 py-2 wrap-anywhere data-highlighted:bg-interactive-hover data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring">
                  <span>{place.name}</span>
                  {source === "search" ? (
                    <span className="text-muted-foreground text-xs">
                      {[place.formatted, place.category].filter(Boolean).join(" · ")}
                    </span>
                  ) : null}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
