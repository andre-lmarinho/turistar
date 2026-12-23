"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { validEmail } from "@/features/auth/lib/validEmail";
import { sendResetPasswordEmail } from "@/features/auth/services/sendResetPasswordEmail";
import { buildLoginHref } from "@/lib/urls/paths";
import { AccessShell } from "@/modules/auth/components/AccessShell";
import { Button } from "@/ui/components/button";
import { EmailField, Form, InputError } from "@/ui/components/inputs";

export function ForgotPasswordView({ nextPath }: { nextPath: string | null }) {
  const t = useTranslations();
  const [result, setResult] = useState<"sent" | "failed" | null>(null);

  const formMethods = useForm<{ email: string }>({
    defaultValues: { email: "" },
  });
  const { register, formState } = formMethods;
  const handleSubmit = async ({ email }: { email: string }) => {
    setResult(null);
    try {
      await sendResetPasswordEmail(email, nextPath);
      setResult("sent");
    } catch {
      setResult("failed");
    }
  };

  return (
    <AccessShell
      title={t("forgotPasswordTitle")}
      footer={
        <Link
          href={buildLoginHref(nextPath)}
          className="text-foreground font-medium hover:underline underline-offset-4">
          {t("backToLogin")}
        </Link>
      }>
      <Form
        form={formMethods}
        onSubmit={handleSubmit}
        className="grid gap-6"
        aria-busy={formState.isSubmitting}
        noValidate>
        <EmailField
          label={t("email")}
          placeholder={t("emailPlaceholder")}
          autoComplete="email"
          readOnly={formState.isSubmitting}
          required
          {...register("email", {
            required: "emailRequired",
            validate: (value) => validEmail(value) || "emailInvalid",
          })}
        />
        {result === "failed" ? <InputError message={t("resetEmailError")} /> : null}
        {result === "sent" ? (
          <output className="text-muted-foreground text-sm" aria-live="polite">
            {t("resetEmailSent")}
          </output>
        ) : null}
        <Button
          type="submit"
          disabled={formState.isSubmitting}
          loading={formState.isSubmitting}
          typography="prominent">
          {t("sendResetLink")}
        </Button>
      </Form>
      <p role="status" className="sr-only">
        {formState.isSubmitting ? t("sendingResetLink") : ""}
      </p>
    </AccessShell>
  );
}
