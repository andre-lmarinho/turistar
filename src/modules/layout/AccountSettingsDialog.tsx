"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useForm } from "react-hook-form";

import {
  MAX_USERNAME_LENGTH,
  normalizeUsername,
  validUsername,
} from "@/features/profile/utils/validUsername";
import { isRecord } from "@/lib/typeGuards";
import { LanguageSelect } from "@/modules/auth/components/LanguageSelect";
import { trpc } from "@/trpc/react";
import { Button } from "@/ui/components/button";
import { Dialog, DialogContent, DialogHeader } from "@/ui/components/dialog";
import { Form, InputField } from "@/ui/components/form";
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
  const updateProfile = trpc.viewer.profile.update.useMutation();

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!updateProfile.isPending) onOpenChange(nextOpen);
      }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-xl rounded-2xl">
        <DialogHeader
          title={t("accountSettings")}
          description={t("accountSettingsDescription")}
          closeDisabled={updateProfile.isPending}
        />
        <ProfileForm
          values={{ displayName: displayName ?? "", slug: slug ?? "" }}
          onCancel={() => onOpenChange(false)}
          onSave={async (profile) => {
            await updateProfile.mutateAsync(profile);
            onOpenChange(false);
            router.replace(`/u/${profile.slug}`);
            router.refresh();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

type ProfileValues = { displayName: string; slug: string };

function ProfileForm({
  values,
  onSave,
  onCancel,
}: {
  values: ProfileValues;
  onSave: (profile: ProfileValues) => Promise<void>;
  onCancel: () => void;
}) {
  const t = useTranslations();
  const { theme, setTheme } = useTheme();
  const form = useForm({ values });
  const {
    register,
    setError,
    formState: { errors, isSubmitting: isSaving },
  } = form;
  return (
    <Form
      form={form}
      noValidate
      className="grid gap-5 p-5"
      onSubmit={async (profile) => {
        form.clearErrors("root.submit");
        try {
          await onSave(profile);
        } catch (error) {
          if (isRecord(error) && isRecord(error.data) && error.data.code === "CONFLICT") {
            setError("slug", { message: "usernameTaken" });
          } else {
            setError("root.submit", { message: "settingsSaveFailed" });
          }
        }
      }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <InputField
            id="account-display-name"
            label={t("nameLabel")}
            autoComplete="name"
            placeholder={t("namePlaceholder")}
            maxLength={80}
            readOnly={isSaving}
            required
            {...register("displayName", {
              setValueAs: (value: string) => value.trim(),
              validate: (value) => Boolean(value) || "nameRequired",
            })}
          />
        </div>
        <div>
          <InputField
            id="account-username"
            label={t("username")}
            autoComplete="username"
            spellCheck={false}
            autoCapitalize="none"
            maxLength={MAX_USERNAME_LENGTH}
            readOnly={isSaving}
            aria-describedby="account-profile-hint"
            required
            {...register("slug", {
              setValueAs: normalizeUsername,
              validate: (value) => validUsername(value) || "usernameInvalid",
            })}
          />
          <p id="account-profile-hint" className="text-muted-foreground mt-1 text-xs wrap-break-word">
            {t("profileAvailableAt", {
              username: form.watch("slug") || "your-username",
            })}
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

      {errors.root?.submit ? (
        <p className="text-destructive-text text-sm" role="alert">
          {t("settingsSaveFailed")}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" disabled={isSaving} onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" aria-disabled={isSaving} aria-busy={isSaving} className="gap-2">
          {isSaving ? <Spinner className="size-4" /> : null}
          {t("saveChanges")}
        </Button>
      </div>
      <p role="status" className="sr-only">
        {isSaving ? t("saving") : ""}
      </p>
    </Form>
  );
}
