"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { changePassword } from "@/features/auth/handlers/changePassword";
import { sendResetPasswordEmail } from "@/features/auth/handlers/sendResetPasswordEmail";
import { buildResetPasswordRedirectUrl } from "@/features/auth/lib/redirect";
import { MIN_PASSWORD_LENGTH, validPassword } from "@/features/auth/utils/validPassword";
import { Button } from "@/ui/components/button";
import { Form, InputError, PasswordField } from "@/ui/components/inputs";

type ChangePasswordProps = {
  email: string;
  onPendingChange: (pending: boolean) => void;
  onChanged: () => void;
  onCancel: () => void;
};

export function ChangePassword({ email, onPendingChange, onChanged, onCancel }: ChangePasswordProps) {
  const t = useTranslations();
  const [resetLink, setResetLink] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const form = useForm({ defaultValues: { currentPassword: "", newPassword: "" } });
  const {
    register,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = form;

  useEffect(() => setFocus("currentPassword"), [setFocus]);

  async function sendResetLink() {
    if (resetLink === "sending") return;
    setResetLink("sending");
    try {
      const redirectTo = buildResetPasswordRedirectUrl(null, window.location.origin);
      await sendResetPasswordEmail({ email, redirectTo });
      setResetLink("sent");
    } catch {
      setResetLink("failed");
    }
  }

  return (
    <Form
      form={form}
      noValidate
      className="grid gap-4"
      aria-label={t("changePassword")}
      onSubmit={async (passwords) => {
        form.clearErrors("root.submit");
        onPendingChange(true);
        try {
          const result = await changePassword({ email, ...passwords });
          if (result === "changed") onChanged();
          else if (result === "wrongPassword") setError("currentPassword", { message: "passwordIncorrect" });
          else setError("root.submit", { message: "passwordChangeFailed" });
        } catch {
          setError("root.submit", { message: "passwordChangeFailed" });
        } finally {
          onPendingChange(false);
        }
      }}>
      {/* Tells password managers which account the new password belongs to. */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <div>
        <PasswordField
          id="account-current-password"
          label={t("currentPassword")}
          autoComplete="current-password"
          readOnly={isSubmitting}
          required
          {...register("currentPassword", { required: "passwordRequired" })}
        />
        {resetLink === "sent" ? null : (
          <button
            type="button"
            aria-disabled={resetLink === "sending"}
            onClick={sendResetLink}
            className="mt-2 cursor-pointer text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground aria-disabled:opacity-60">
            {t(resetLink === "sending" ? "sendingResetLink" : "forgotPasswordTitle")}
          </button>
        )}
        <p role="status" className="mt-2 text-sm text-muted-foreground empty:hidden">
          {resetLink === "sent" ? t("resetEmailSent") : ""}
        </p>
        {resetLink === "failed" ? <InputError message={t("resetEmailError")} /> : null}
      </div>
      <PasswordField
        id="account-new-password"
        label={t("newPassword")}
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        readOnly={isSubmitting}
        required
        {...register("newPassword", {
          required: "passwordRequired",
          validate: (value, { currentPassword }) =>
            !validPassword(value) ? "passwordMinLength" : value !== currentPassword || "passwordUnchanged",
        })}
      />
      {errors.root?.submit ? <InputError message={t("passwordChangeFailed")} /> : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={isSubmitting} onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" aria-disabled={isSubmitting} loading={isSubmitting}>
          {t("updatePassword")}
        </Button>
      </div>
      <p role="status" className="sr-only">
        {isSubmitting ? t("updatingPassword") : ""}
      </p>
    </Form>
  );
}
