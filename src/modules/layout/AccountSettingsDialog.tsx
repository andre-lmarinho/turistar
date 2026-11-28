"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";

import type { SubmitEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { normalizeUsername, validUsername } from "@/features/profile/utils/validUsername";
import { isRecord } from "@/lib/typeGuards";
import { LanguageSelect } from "@/modules/auth/components/LanguageSelect";
import { trpc } from "@/trpc/react";
import { Button } from "@/ui/components/button";
import { Dialog, DialogContent, DialogHeader } from "@/ui/components/dialog";
import { InputField } from "@/ui/components/form";
import { Spinner } from "@/ui/components/loading/Spinner";
import { cn } from "@/ui/utils/cn";

const themeChoices = [
  {
    value: "system",
    label: "themeSystem",
    preview: "bg-linear-to-r from-white from-50% to-neutral-800 to-50%",
  },
  { value: "light", label: "themeLight", preview: "bg-white" },
  { value: "dark", label: "themeDark", preview: "bg-neutral-800" },
] as const;

type AccountSettingsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  displayName: string | null;
  slug: string | null;
};

export function AccountSettingsDialog({ open, onOpenChange, displayName, slug }: AccountSettingsDialogProps) {
  const t = useTranslations();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [name, setName] = useState(displayName ?? "");
  const [username, setUsername] = useState(slug ?? "");
  const [error, setError] = useState<{
    field: "displayName" | "username" | "submit";
    message: string;
  } | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const updateProfile = trpc.viewer.profile.update.useMutation();

  useEffect(() => {
    if (!open) return;
    setName(displayName ?? "");
    setUsername(slug ?? "");
    setError(null);
  }, [displayName, open, slug]);

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;
    const normalizedUsername = normalizeUsername(username);
    if (!name.trim()) {
      setError({ field: "displayName", message: t("nameRequired") });
      nameRef.current?.focus();
      return;
    }
    if (!validUsername(normalizedUsername)) {
      setError({ field: "username", message: t("usernameInvalid") });
      usernameRef.current?.focus();
      return;
    }

    setError(null);
    submitting.current = true;
    try {
      await updateProfile.mutateAsync({ displayName: name.trim(), slug: normalizedUsername });
      onOpenChange(false);
      router.replace(`/u/${normalizedUsername}`);
      router.refresh();
    } catch (cause) {
      const usernameTaken = isRecord(cause) && isRecord(cause.data) && cause.data.code === "CONFLICT";
      setError({
        field: usernameTaken ? "username" : "submit",
        message: t(usernameTaken ? "usernameTaken" : "settingsSaveFailed"),
      });
    } finally {
      submitting.current = false;
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting.current) onOpenChange(nextOpen);
      }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-xl rounded-2xl bg-card">
        <DialogHeader
          title={t("accountSettings")}
          description={t("accountSettingsDescription")}
          closeDisabled={updateProfile.isPending}
        />
        <form onSubmit={handleSubmit} noValidate className="grid gap-5 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <InputField
                ref={nameRef}
                id="account-display-name"
                label={t("nameLabel")}
                name="displayName"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setError((current) => (current?.field === "displayName" ? null : current));
                }}
                autoComplete="name"
                placeholder={t("namePlaceholder")}
                maxLength={80}
                readOnly={updateProfile.isPending}
                aria-invalid={error?.field === "displayName"}
                aria-describedby={error?.field === "displayName" ? "account-name-error" : undefined}
                required
              />
              {error?.field === "displayName" ? (
                <p id="account-name-error" role="alert" className="text-destructive-text mt-1 text-sm">
                  {error.message}
                </p>
              ) : null}
            </div>
            <div>
              <InputField
                ref={usernameRef}
                id="account-username"
                label={t("username")}
                name="username"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  setError((current) => (current?.field === "username" ? null : current));
                }}
                autoComplete="username"
                spellCheck={false}
                autoCapitalize="none"
                maxLength={28}
                readOnly={updateProfile.isPending}
                aria-invalid={error?.field === "username"}
                aria-describedby={
                  error?.field === "username"
                    ? "account-username-error account-profile-hint"
                    : "account-profile-hint"
                }
                required
              />
              {error?.field === "username" ? (
                <p id="account-username-error" role="alert" className="text-destructive-text mt-1 text-sm">
                  {error.message}
                </p>
              ) : null}
              <p id="account-profile-hint" className="text-muted-foreground mt-1 text-xs wrap-break-word">
                {t("profileAvailableAt", { username: normalizeUsername(username) || "your-username" })}
              </p>
            </div>
          </div>

          <fieldset className="min-w-0">
            <legend className="mb-3 w-full border-b pb-2 text-sm font-semibold">{t("appearance")}</legend>
            <div className="grid grid-cols-3 gap-2">
              {themeChoices.map(({ value, label, preview }) => (
                <label key={value} className="relative cursor-pointer">
                  <input
                    type="radio"
                    name="theme"
                    value={value}
                    checked={(theme ?? "system") === value}
                    onChange={() => setTheme(value)}
                    className="peer sr-only"
                  />
                  <span className="flex h-full flex-col items-center gap-2 rounded-lg border p-2 text-center text-xs peer-checked:border-foreground peer-checked:bg-muted peer-checked:font-semibold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex h-8 w-full max-w-20 flex-col justify-center gap-1 rounded border border-neutral-400 px-2",
                        preview
                      )}>
                      <span className="h-0.5 w-1/2 bg-neutral-500" />
                      <span className="h-0.5 w-3/4 bg-neutral-400" />
                    </span>
                    {t(label)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex items-center justify-between gap-3 border-y py-3">
            <span className="text-sm font-medium">{t("language")}</span>
            <LanguageSelect className="flex flex-col items-end" />
          </div>

          {error?.field === "submit" ? (
            <p className="text-destructive-text text-sm" role="alert">
              {error.message}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              disabled={updateProfile.isPending}
              onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              aria-disabled={updateProfile.isPending}
              aria-busy={updateProfile.isPending}
              className="gap-2">
              {updateProfile.isPending ? <Spinner className="size-4" /> : null}
              {t("saveChanges")}
            </Button>
          </div>
          <p role="status" className="sr-only">
            {updateProfile.isPending ? t("saving") : ""}
          </p>
        </form>
      </DialogContent>
    </Dialog>
  );
}
