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
import { Avatar } from "@/ui/components/display";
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

const actionStyles = "min-h-11 shrink-0 border-border px-3";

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

  const savedName = form.formState.defaultValues?.displayName || null;
  const editButton =
    editing === "profile" ? null : (
      <Button
        ref={lastEdited?.section === "profile" ? focusElement : undefined}
        variant="accent"
        className={actionStyles}
        disabled={editing !== null}
        onClick={() => edit("profile")}>
        {t("editProfile")}
      </Button>
    );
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
        <div className="divide-y px-4 *:py-5 sm:px-5">
          <section aria-label={t("profile")} className="pt-1!">
            <div className="flex flex-wrap items-center gap-4">
              <Avatar displayName={savedName} photoUrl={photoUrl} size="lg" />
              <div className="min-w-0 flex-1 basis-40 wrap-anywhere">
                <p className="font-heading text-lg/6.5 font-semibold tracking-tight">
                  {savedName || t("travelerFallback")}
                </p>
                {email ? <p className="text-sm text-muted-foreground">{email}</p> : null}
              </div>
            </div>
            <div className="mt-4">
              {/* Visitors share the demo account, so a photo there would show to strangers. */}
              {isDemoUser(email) ? editButton : <ProfilePhoto photoUrl={photoUrl}>{editButton}</ProfilePhoto>}
            </div>
            {editing === "profile" ? (
              <Form
                form={form}
                noValidate
                className="mt-5 grid gap-4"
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
                  className="h-11 px-3"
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
                    className="h-11 px-3"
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
                    className="min-h-11 px-4"
                    disabled={isSaving}
                    onClick={() => {
                      form.reset();
                      finish("profile", false);
                    }}>
                    {t("cancel")}
                  </Button>
                  <Button type="submit" className="min-h-11 px-4" disabled={!isDirty} loading={isSaving}>
                    {t("saveChanges")}
                  </Button>
                </div>
                <p role="status" className="sr-only">
                  {isSaving ? t("saving") : ""}
                </p>
              </Form>
            ) : null}
            <p role="status" className="mt-2 text-sm text-muted-foreground empty:hidden">
              {savedSection === "profile" ? t("profileSaved") : ""}
            </p>
          </section>

          <div className="grid gap-5">
            <AccountPreferences />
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
  action: string;
  disabled: boolean;
  /** Returns the focus here when the form that replaced this row closes. */
  focusOnMount: boolean;
  onEdit: () => void;
};

function SettingRow({ label, action, disabled, focusOnMount, onEdit }: SettingRowProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <p className="text-sm/5 font-medium text-foreground">{label}</p>
      <Button
        ref={focusOnMount ? focusElement : undefined}
        variant="accent"
        className={actionStyles}
        disabled={disabled}
        onClick={onEdit}>
        {action}
      </Button>
    </div>
  );
}
