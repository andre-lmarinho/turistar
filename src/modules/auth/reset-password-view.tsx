"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { readResetPasswordParams } from "@/features/auth/lib/readResetPasswordParams";
import { MIN_PASSWORD_LENGTH, validPassword } from "@/features/auth/lib/validPassword";
import { exchangeResetPasswordSession } from "@/features/auth/services/exchangeResetPasswordSession";
import { updatePassword } from "@/features/auth/services/updatePassword";
import { buildForgotPasswordHref, buildLoginHref } from "@/lib/urls/paths";
import { AccessShell } from "@/modules/auth/components/AccessShell";
import { Button, buttonStyles } from "@/ui/components/button";
import { Spinner } from "@/ui/components/display";
import { Form, InputError, PasswordField } from "@/ui/components/inputs";
import { focusElement } from "@/ui/utils/focusElement";
import { useBrowserValue } from "@/ui/utils/useBrowserValue";

const readHash = () => window.location.hash.replace(/^#/, "");

export function ResetPasswordView({ nextPath }: { nextPath: string | null }) {
  const searchParams = useSearchParams();
  const t = useTranslations();
  const [updateFailed, setUpdateFailed] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);

  const formMethods = useForm<{ password: string }>({
    defaultValues: { password: "" },
  });
  const { register, formState } = formMethods;
  // The server never sees the hash, so the link is unknown until the browser renders.
  const hash = useBrowserValue(readHash);
  const { code, error } =
    hash === null
      ? { code: null, error: null }
      : readResetPasswordParams(searchParams, new URLSearchParams(hash));
  const exchange = useQuery({
    queryKey: ["reset-password-session", code],
    enabled: !!code && !error,
    queryFn: async () => {
      await exchangeResetPasswordSession(code ?? "");
      return true;
    },
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  });
  const exchangeState =
    hash === null || exchange.isFetching
      ? "validating"
      : error || !code || exchange.isError
        ? "error"
        : "ready";

  const handleSubmit = async ({ password }: { password: string }) => {
    setUpdateFailed(false);
    try {
      await updatePassword(password);
      setPasswordUpdated(true);
    } catch {
      setUpdateFailed(true);
    }
  };

  return (
    <AccessShell
      title={t("resetPasswordTitle")}
      footer={
        <Link href={buildLoginHref(nextPath)} className="text-foreground hover:underline">
          {t("backToLogin")}
        </Link>
      }>
      {exchangeState === "validating" ? (
        <p role="status" className="text-muted-foreground flex items-center gap-2 text-sm">
          <Spinner className="size-4 shrink-0" />
          {t("validatingResetLink")}
        </p>
      ) : exchangeState === "error" ? (
        <div className="grid gap-6">
          <InputError message={t("invalidResetLink")} />
          <Link href={buildForgotPasswordHref(nextPath)} className={buttonStyles()}>
            {t("requestNewResetLink")}
          </Link>
        </div>
      ) : passwordUpdated ? (
        <p ref={focusElement} role="status" tabIndex={-1} className="text-muted-foreground text-sm">
          {t("passwordUpdated")}
        </p>
      ) : (
        <Form
          form={formMethods}
          onSubmit={handleSubmit}
          className="grid gap-6"
          aria-busy={formState.isSubmitting}
          noValidate>
          <PasswordField
            label={t("newPassword")}
            placeholder={t("createPasswordPlaceholder")}
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            readOnly={formState.isSubmitting}
            required
            {...register("password", {
              required: "passwordRequired",
              validate: (value) => validPassword(value) || "passwordMinLength",
            })}
          />
          {updateFailed ? <InputError message={t("resetPasswordError")} /> : null}
          <Button
            type="submit"
            disabled={formState.isSubmitting}
            loading={formState.isSubmitting}
            typography="prominent">
            {t("updatePassword")}
          </Button>
        </Form>
      )}
      <p role="status" className="sr-only">
        {formState.isSubmitting ? t("updatingPassword") : ""}
      </p>
    </AccessShell>
  );
}
