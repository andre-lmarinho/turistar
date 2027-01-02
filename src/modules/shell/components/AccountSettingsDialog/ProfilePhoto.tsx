"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, startTransition } from "react";
import { PhotoPicker } from "@/modules/shell/components/PhotoPicker";
import { squarePhoto } from "@/modules/shell/lib/encodePhoto";
import { useTRPC } from "@/trpc/client";

type ProfilePhotoProps = {
  photoUrl: string | null;
  /** Another action on the profile, on the same row. */
  children?: ReactNode;
};

export function ProfilePhoto({ photoUrl, children }: ProfilePhotoProps) {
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
      {children}
    </PhotoPicker>
  );
}
