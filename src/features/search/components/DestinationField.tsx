"use client";

import { useTranslations } from "next-intl";
import { useController } from "react-hook-form";

import { Search } from "@/ui/components/display";
import { FieldErrorMessage, Label } from "@/ui/components/inputs";

import { shortPlaceName } from "../lib/shortPlaceName";
import type { Destination } from "../types";
import { PlaceSearchInput } from "./PlaceSearchInput";

interface DestinationFieldProps {
  id: string;
  disabled: boolean;
  /** A taller field with a search icon, for forms that start with the destination. */
  prominent?: boolean;
}

export function DestinationField({ id, disabled, prominent = false }: DestinationFieldProps) {
  const t = useTranslations();
  const { field, fieldState } = useController<{ destination: Destination }, "destination">({
    name: "destination",
    rules: { validate: (destination) => Boolean(shortPlaceName(destination.name)) || "chooseDestination" },
  });
  const errorId = `${id}-error`;

  return (
    <div>
      <Label htmlFor={id}>{t("destinationLabel")}</Label>
      <div className="relative">
        {prominent ? (
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute inset-s-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
        ) : null}
        <PlaceSearchInput
          {...field}
          id={id}
          source="city-country"
          value={field.value.name}
          onChange={(value) => field.onChange(typeof value === "string" ? { name: value } : value)}
          placeholder={t(prominent ? "destinationPlaceholder" : "destinationLabel")}
          disabled={disabled}
          aria-invalid={fieldState.invalid}
          aria-describedby={fieldState.invalid ? errorId : undefined}
          className={prominent ? "h-11 ps-9" : undefined}
        />
      </div>
      <FieldErrorMessage fieldName="destination" id={errorId} />
    </div>
  );
}
