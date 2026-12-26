"use client";

import { useTranslations } from "next-intl";

import { TRANSPORT_KINDS, type TransportKind } from "@/features/activity/types";
import { PlaceSearchInput } from "@/features/search/components/PlaceSearchInput";
import { Button, toggleStyles } from "@/ui/components/button";
import { Label, labelStyles } from "@/ui/components/inputs";
import { cn } from "@/ui/utils/cn";

import { TRANSPORT_ICONS } from "../lib/transportKinds";

type TransportRouteProps = {
  kind: TransportKind;
  from: string;
  to: string;
  destCoords: { lat: number; lng: number } | null;
  onKindChange: (kind: TransportKind) => void;
  onRouteChange: (route: { address?: string; destination?: string }) => void;
  onBlur: () => void;
};

/** How people travel, from where and to where. */
export function TransportRoute({
  kind,
  from,
  to,
  destCoords,
  onKindChange,
  onRouteChange,
  onBlur,
}: TransportRouteProps) {
  const t = useTranslations();
  const ends = [
    { id: "transport-from", label: "transportFrom", value: from, field: "address" },
    { id: "transport-to", label: "transportTo", value: to, field: "destination" },
  ] as const;

  return (
    <>
      <fieldset className="min-w-0">
        <legend className={labelStyles}>{t("transportKind")}</legend>
        <div className="flex flex-wrap gap-1">
          {TRANSPORT_KINDS.map((option) => {
            const Icon = TRANSPORT_ICONS[option];
            return (
              <Button
                key={option}
                variant="ghost"
                aria-pressed={option === kind}
                onClick={() => onKindChange(option)}
                className={cn(toggleStyles, "text-muted-foreground")}>
                <Icon aria-hidden="true" className="size-4" />
                {t(option)}
              </Button>
            );
          })}
        </div>
      </fieldset>
      {ends.map(({ id, label, value, field }) => (
        <section key={id}>
          <Label htmlFor={id}>{t(label)}</Label>
          <PlaceSearchInput
            id={id}
            name={field}
            placeholder={t("transportPlaceholder")}
            value={value}
            onChange={(next) => onRouteChange({ [field]: typeof next === "string" ? next : next.name })}
            onBlur={onBlur}
            latitude={destCoords?.lat}
            longitude={destCoords?.lng}
            source="search"
          />
        </section>
      ))}
    </>
  );
}
