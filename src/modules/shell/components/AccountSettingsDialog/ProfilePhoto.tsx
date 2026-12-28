"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { startTransition } from "react";
import { PhotoPicker } from "@/modules/shell/components/PhotoPicker";
import { squarePhoto } from "@/modules/shell/lib/encodePhoto";
import { useTRPC } from "@/trpc/client";
import { Avatar } from "@/ui/components/display";

type ProfilePhotoProps = { displayName: string | null; photoUrl: string | null };

export function ProfilePhoto({ displayName, photoUrl }: ProfilePhotoProps) {
  const t = useTranslations();
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const setPhoto = useMutation(trpc.viewer.profile.setPhoto.mutationOptions());

  return (
    <PhotoPicker
      chooseLabel={t(photoUrl ? "changePhoto" : "choosePhoto")}
      canRemove={photoUrl !== null}
      encode={squarePhoto}
      onSave={async (image) => {
        await setPhoto.mutateAsync({ image });
        void queryClient.invalidateQueries(trpc.viewer.members.pathFilter());
        startTransition(() => router.refresh());
      }}>
      <Avatar displayName={displayName} photoUrl={photoUrl} />
      <p className="min-w-0 flex-1 text-sm/5 font-medium text-foreground">{t("photo")}</p>
    </PhotoPicker>
  );
}
