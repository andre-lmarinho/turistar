"use client";

import { useMutation } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { flushSync } from "react-dom";
import { useForm } from "react-hook-form";

import { isDemoUser } from "@/features/demo/lib/demo";
import { MAX_USERNAME_LENGTH, normalizeUsername, validUsername } from "@/features/profile/lib/validUsername";
import { MAX_DISPLAY_NAME_LENGTH } from "@/features/profile/types";
import { dashboardPath } from "@/lib/urls/paths";
import { useTRPC } from "@/trpc/client";
import { getErrorCode } from "@/trpc/errorCode";
import { Button } from "@/ui/components/button";
import { Form, InputField } from "@/ui/components/inputs";
import { Dialog, DialogContent, DialogHeader, DiscardChangesDialog, toast } from "@/ui/components/overlays";
import { focusElement } from "@/ui/utils/focusElement";

import { AccountPreferences } from "./AccountPreferences";
import { ChangePassword, CURRENT_PASSWORD_ID } from "./ChangePassword";
import { ProfilePhoto } from "./ProfilePhoto";

export type Account = {
  displayName: string | null;
  photoUrl: string | null;
  slug: string;
  email: string | null;
};

type AccountSettingsDialogProps = Account & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type Section = "profile" | "password";

export function AccountSettingsDialog({
  open,
  onOpenChange,
  displayName,
  photoUrl,
  slug,
  email,
}: AccountSettingsDialogProps) {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const trpc = useTRPC();
  const updateProfile = useMutation(trpc.viewer.profile.update.mutationOptions());
  const [editing, setEditing] = useState<Section | null>(null);
  const [lastEdited, setLastEdited] = useState<{ section: Section; saved: boolean } | null>(null);
  const [changingPassword, setChangingPassword] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const form = useForm({ values: { displayName: displayName ?? "", slug } });
  const {
    register,
    setError,
    setFocus,
    formState: { isDirty, isSubmitting: isSaving },
  } = form;
  const busy = isSaving || changingPassword;

  function edit(section: Section) {
    flushSync(() => {
      setLastEdited(null);
      setEditing(section);
    });
    if (section === "profile") setFocus("displayName");
    else document.getElementById(CURRENT_PASSWORD_ID)?.focus();
  }

  function finish(section: Section, saved: boolean) {
    setEditing(null);
    setLastEdited({ section, saved });
  }

  function close() {
    form.reset();
    setEditing(null);
    setLastEdited(null);
    onOpenChange(false);
  }

  const savedSection = lastEdited?.saved ? lastEdited.section : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen || busy) return;
        if (isDirty) setDiscardOpen(true);
        else close();
      }}>
      <DialogContent className="max-w-lg">
        <DialogHeader
          title={t("accountSettings")}
          description={t("accountSettingsDescription")}
          closeDisabled={busy}
        />
        <div className="grid gap-8 p-4 sm:p-5">
          <AccountPreferences />

          {/* Visitors share the demo account, so a photo there would show to strangers. */}
          {!isDemoUser(email) && <ProfilePhoto displayName={displayName} photoUrl={photoUrl} />}

          <div>
            {editing === "profile" ? (
              <Form
                form={form}
                noValidate
                className="grid gap-4"
                aria-label={t("profile")}
                onSubmit={async (profile) => {
                  try {
                    await updateProfile.mutateAsync(profile);
                  } catch (error) {
                    if (getErrorCode(error) === "CONFLICT") {
                      setError("slug", { message: "usernameTaken" });
                    } else {
                      toast.error(t("settingsSaveFailed"));
                    }
                    return;
                  }
                  form.reset(profile);
                  finish("profile", true);
                  // The username is part of the dashboard address. Other pages, such as a trip, stay open.
                  if (pathname === dashboardPath(slug)) router.replace(dashboardPath(profile.slug));
                  router.refresh();
                }}>
                <InputField
                  id="account-display-name"
                  label={t("nameLabel")}
                  autoComplete="name"
                  placeholder={t("namePlaceholder")}
                  maxLength={MAX_DISPLAY_NAME_LENGTH}
                  readOnly={isSaving}
                  required
                  {...register("displayName", {
                    setValueAs: (value: string) => value.trim(),
                    validate: (value) => Boolean(value) || "nameRequired",
                  })}
                />
                <div>
                  <InputField
                    id="account-username"
                    label={t("username")}
                    autoComplete="off"
                    spellCheck={false}
                    autoCapitalize="none"
                    maxLength={MAX_USERNAME_LENGTH}
                    readOnly={isSaving}
                    required
                    aria-describedby="account-username-hint"
                    {...register("slug", {
                      setValueAs: normalizeUsername,
                      validate: (value) => validUsername(value) || "usernameInvalid",
                    })}
                  />
                  <p id="account-username-hint" className="mt-2 text-sm text-muted-foreground">
                    {t("usernameHint")}
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="ghost"
                    disabled={isSaving}
                    onClick={() => {
                      form.reset();
                      finish("profile", false);
                    }}>
                    {t("cancel")}
                  </Button>
                  <Button type="submit" disabled={!isDirty} loading={isSaving}>
                    {t("saveChanges")}
                  </Button>
                </div>
                <p role="status" className="sr-only">
                  {isSaving ? t("saving") : ""}
                </p>
              </Form>
            ) : (
              <SettingRow
                label={t("profile")}
                value={form.getValues("displayName")}
                action={t("editProfile")}
                disabled={editing !== null}
                focusOnMount={lastEdited?.section === "profile"}
                onEdit={() => edit("profile")}
              />
            )}
            <p role="status" className="mt-2 text-sm text-muted-foreground empty:hidden">
              {savedSection === "profile" ? t("profileSaved") : ""}
            </p>
          </div>

          {/* Visitors share the demo account, so nobody can change its password. */}
          {email && !isDemoUser(email) ? (
            <div>
              {editing === "password" ? (
                <ChangePassword
                  email={email}
                  onPendingChange={setChangingPassword}
                  onChanged={() => finish("password", true)}
                  onCancel={() => finish("password", false)}
                />
              ) : (
                <SettingRow
                  label={t("password")}
                  action={t("changePassword")}
                  disabled={editing !== null}
                  focusOnMount={lastEdited?.section === "password"}
                  onEdit={() => edit("password")}
                />
              )}
              <p role="status" className="mt-2 text-sm text-muted-foreground empty:hidden">
                {savedSection === "password" ? t("passwordChanged") : ""}
              </p>
            </div>
          ) : null}
        </div>
      </DialogContent>
      <DiscardChangesDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        description={t("discardAccountSettings")}
        onConfirm={close}
      />
    </Dialog>
  );
}

type SettingRowProps = {
  label: string;
  value?: string;
  action: string;
  disabled: boolean;
  /** Returns the focus here when the form that replaced this row closes. */
  focusOnMount: boolean;
  onEdit: () => void;
};

function SettingRow({ label, value, action, disabled, focusOnMount, onEdit }: SettingRowProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0 text-sm/5">
        <p className="font-medium text-foreground">{label}</p>
        {value ? <p className="truncate text-muted-foreground">{value}</p> : null}
      </div>
      <Button
        ref={focusOnMount ? focusElement : undefined}
        variant="accent"
        className="shrink-0"
        disabled={disabled}
        onClick={onEdit}>
        {action}
      </Button>
    </div>
  );
}
