"use client";

import { useTranslations } from "next-intl";
import { useController } from "react-hook-form";

import { FieldErrorMessage, Label } from "@/ui/components/inputs";

import type { Destination } from "../types";
import { PlaceSearchInput } from "./PlaceSearchInput";

export function destinationShortName({ name }: Destination): string {
  return name.split(",")[0].trim();
}

export function DestinationField({ id, disabled }: { id: string; disabled: boolean }) {
  const t = useTranslations();
  const { field, fieldState } = useController<{ destination: Destination }, "destination">({
    name: "destination",
    rules: { validate: (destination) => Boolean(destinationShortName(destination)) || "chooseDestination" },
  });
  const errorId = `${id}-error`;

  return (
    <div>
      <Label htmlFor={id}>{t("destinationLabel")}</Label>
      <PlaceSearchInput
        {...field}
        id={id}
        source="city-country"
        value={field.value.name}
        onChange={(value) => field.onChange(typeof value === "string" ? { name: value } : value)}
        placeholder={t("destinationLabel")}
        disabled={disabled}
        aria-invalid={fieldState.invalid}
        aria-describedby={fieldState.invalid ? errorId : undefined}
      />
      <FieldErrorMessage fieldName="destination" id={errorId} />
    </div>
  );
}
