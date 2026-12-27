"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

import { useHighlights } from "@/features/search/hooks/useHighlights";
import type { Coordinates } from "@/lib/coordinates";
import { Button } from "@/ui/components/button";
import { surfaceStyles } from "@/ui/components/display";

import { ExploreDialogTrigger } from "./ExploreDialog";

const PHOTOS = 3;

type ExploreCardProps = {
  destination: string;
  destCoords: Coordinates | null;
  /** The day, or `IDEAS_ID`, that the first places go to. */
  dayId: string;
};

/** Starts a trip that has nothing yet. */
export function ExploreCard({ destination, destCoords, dayId }: ExploreCardProps) {
  const t = useTranslations();
  const { data, isLoading } = useHighlights(destCoords);
  const photos = data ? [...data.see, ...data.do].filter(({ imageUrl }) => imageUrl).slice(0, PHOTOS) : [];

  return (
    <section className={surfaceStyles({ className: "overflow-hidden" })}>
      {(isLoading || photos.length === PHOTOS) && (
        // As tall as its photos, so the button stays in place when they arrive.
        <div aria-hidden="true" className="grid aspect-4/1 grid-cols-3 gap-0.5 bg-muted">
          {photos.map(({ name, imageUrl = "" }) => (
            <Image
              key={name}
              src={imageUrl}
              alt=""
              width={160}
              height={120}
              className="size-full min-h-0 object-cover"
            />
          ))}
        </div>
      )}
      <div className="p-3">
        <h2 className="text-sm/5 font-semibold text-balance">{t("exploreTitle", { destination })}</h2>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">{t("exploreIntro")}</p>
        <ExploreDialogTrigger payload={{ dayId }} render={<Button icon="Compass" />} className="mt-3 w-full">
          {t("exploreAction")}
        </ExploreDialogTrigger>
      </div>
    </section>
  );
}
