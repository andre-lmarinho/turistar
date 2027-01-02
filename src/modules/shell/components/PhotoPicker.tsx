"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useRef, useState, useTransition } from "react";

import { Button } from "@/ui/components/button";
import { InputError } from "@/ui/components/inputs";

type PhotoPickerProps = {
  children?: ReactNode;
  chooseLabel: string;
  canRemove: boolean;
  encode: (file: File) => Promise<string>;
  /** Saves a base64 JPEG, or removes the photo when it gets null. */
  onSave: (image: string | null) => Promise<void>;
};

export function PhotoPicker({ children, chooseLabel, canRemove, encode, onSave }: PhotoPickerProps) {
  const t = useTranslations();
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<"photoUnreadable" | "photoSaveFailed" | null>(null);
  const [saved, setSaved] = useState<"photoSaved" | "photoRemoved" | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const chooseButton = useRef<HTMLButtonElement>(null);

  function save(file: File | null) {
    setError(null);
    setSaved(null);
    startSaving(async () => {
      const image = file && (await encode(file).catch(() => null));
      if (file && !image) return setError("photoUnreadable");
      try {
        await onSave(image);
      } catch {
        return setError("photoSaveFailed");
      }
      setSaved(file ? "photoSaved" : "photoRemoved");
    });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {children}
        <Button
          ref={chooseButton}
          variant="accent"
          className="min-h-11 shrink-0 border-border px-3"
          loading={saving}
          onClick={() => fileInput.current?.click()}>
          {chooseLabel}
        </Button>
        {canRemove && (
          <Button
            variant="ghost"
            className="min-h-11"
            disabled={saving}
            onClick={() => {
              // This button goes away with the photo, so the focus moves first.
              chooseButton.current?.focus();
              save(null);
            }}>
            {t("removePhoto")}
          </Button>
        )}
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
