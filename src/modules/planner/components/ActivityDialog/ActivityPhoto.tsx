"use client";

import { useMutation } from "@tanstack/react-query";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { Activity } from "@/features/activity/types";
import { activityImage } from "@/modules/planner/lib/activityImage";
import { PhotoPicker } from "@/modules/shell/components/PhotoPicker";
import { fitPhoto } from "@/modules/shell/lib/encodePhoto";
import { useTRPC } from "@/trpc/client";
import { labelStyles } from "@/ui/components/inputs";

type ActivityPhotoProps = {
  planId: string;
  activity: Activity;
  /** False in the demo, where visitors share one account. */
  canChange: boolean;
  onChange: (photo: string) => void;
};

/** One photo per activity: the one of the place, until someone adds their own. */
export function ActivityPhoto({ planId, activity, canChange, onChange }: ActivityPhotoProps) {
  const t = useTranslations();
  const addPhoto = useMutation(useTRPC().viewer.plan.addPhoto.mutationOptions());
  const [failedSrc, setFailedSrc] = useState<string>();
  const image = activityImage(activity);
  const src = image.src === failedSrc ? undefined : image.src;
  if (!src && !canChange) return null;

  const preview = src && (
    <Image
      src={src}
      unoptimized={image.unoptimized}
      alt=""
      width={96}
      height={64}
      className="h-16 w-24 shrink-0 rounded-md bg-muted object-cover"
      onError={() => setFailedSrc(src)}
    />
  );

  return (
    <section>
      <p className={labelStyles}>{t("photo")}</p>
      {canChange ? (
        <PhotoPicker
          chooseLabel={t(src ? "changePhoto" : "choosePhoto")}
          canRemove={Boolean(activity.photo)}
          encode={fitPhoto}
          onSave={async (jpeg) => {
            onChange(jpeg ? (await addPhoto.mutateAsync({ planId, image: jpeg })).photo : "");
          }}>
          {preview}
        </PhotoPicker>
      ) : (
        preview
      )}
    </section>
  );
}
