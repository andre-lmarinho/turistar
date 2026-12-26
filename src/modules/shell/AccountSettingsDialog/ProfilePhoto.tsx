"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";

import { useTRPC } from "@/trpc/client";
import { Button } from "@/ui/components/button";
import { Avatar } from "@/ui/components/display";
import { InputError } from "@/ui/components/inputs";

import { cropPhoto } from "./cropPhoto";

type ProfilePhotoProps = { displayName: string | null; photoUrl: string | null };

/** Saves as soon as a photo is chosen. */
export function ProfilePhoto({ displayName, photoUrl }: ProfilePhotoProps) {
  const t = useTranslations();
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const setPhoto = useMutation(trpc.viewer.profile.setPhoto.mutationOptions());
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<"photoUnreadable" | "photoSaveFailed" | null>(null);
  const [saved, setSaved] = useState<"photoSaved" | "photoRemoved" | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const chooseButton = useRef<HTMLButtonElement>(null);

  function save(file: File | null) {
    setError(null);
    setSaved(null);
    startSaving(async () => {
      const image = file && (await cropPhoto(file).catch(() => null));
      if (file && !image) return setError("photoUnreadable");
      try {
        await setPhoto.mutateAsync({ image });
      } catch {
        return setError("photoSaveFailed");
      }
      setSaved(file ? "photoSaved" : "photoRemoved");
      void queryClient.invalidateQueries(trpc.viewer.members.pathFilter());
      startSaving(() => router.refresh());
    });
  }

  return (
    <div>
      <div className="flex items-center gap-3">
        <Avatar displayName={displayName} photoUrl={photoUrl} />
        <p className="min-w-0 flex-1 text-sm/5 font-medium text-foreground">{t("photo")}</p>
        {photoUrl && (
          <Button
            variant="ghost"
            disabled={saving}
            onClick={() => {
              // This button goes away with the photo, so the focus moves first.
              chooseButton.current?.focus();
              save(null);
            }}>
            {t("removePhoto")}
          </Button>
        )}
        <Button
          ref={chooseButton}
          variant="accent"
          className="shrink-0"
          loading={saving}
          onClick={() => !saving && fileInput.current?.click()}>
          {t(photoUrl ? "changePhoto" : "choosePhoto")}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          hidden
          aria-label={t("choosePhoto")}
          onChange={({ currentTarget }) => {
            const file = currentTarget.files?.[0];
            // The same file can be chosen again after an error.
            currentTarget.value = "";
            if (file) save(file);
          }}
        />
      </div>
      {error && <InputError message={t(error)} />}
      <p role="status" className="sr-only">
        {saved && t(saved)}
      </p>
    </div>
  );
}
