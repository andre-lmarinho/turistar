"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { SubmitHandler } from "react-hook-form";
import { useForm } from "react-hook-form";
import { validEmail } from "@/features/auth/lib/validEmail";
import { signInWithPassword } from "@/features/auth/services/signInWithPassword";
import { buildForgotPasswordHref, buildSignupHref, HOME_PATH } from "@/lib/urls/paths";
import { AccessShell } from "@/modules/auth/components/AccessShell";
import { Button } from "@/ui/components/button";
import { EmailField, Form, InputError, Label, PasswordField } from "@/ui/components/inputs";

type LoginValues = { email: string; password: string };

export function LoginView({ nextPath }: { nextPath: string | null }) {
  const t = useTranslations();

  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const formMethods = useForm<LoginValues>({ defaultValues: { email: "", password: "" } });
  const { register, formState } = formMethods;
  const handleSubmit: SubmitHandler<LoginValues> = async (values) => {
    setFailed(false);

    try {
      await signInWithPassword(values);
      setLeaving(true);
      router.push(nextPath ?? HOME_PATH);
      router.refresh();
    } catch {
      setFailed(true);
    }
  };

  const isPending = formState.isSubmitting || leaving;

  return (
    <AccessShell
      title={t("welcomeBack")}
      footer={<Link href={buildSignupHref(nextPath)}>{t("createAccount")}</Link>}>
      <Form
        form={formMethods}
        onSubmit={handleSubmit}
        className="grid gap-6"
        aria-busy={isPending}
        noValidate>
        <EmailField
          label={t("email")}
          placeholder={t("emailPlaceholder")}
          readOnly={isPending}
          required
          {...register("email", {
            required: "emailRequired",
            validate: (email) => validEmail(email) || "emailInvalid",
          })}
        />
        <div>
          <div className="mb-2 flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <Label htmlFor="login-password" className="mb-0">
              {t("password")}
            </Label>
            <Link
              href={buildForgotPasswordHref(nextPath)}
              className="text-muted-foreground inline-flex min-h-6 items-center text-sm hover:text-foreground hover:underline underline-offset-4">
              {t("forgotPassword")}
            </Link>
          </div>
          <PasswordField
            id="login-password"
            placeholder={t("passwordPlaceholder")}
            autoComplete="current-password"
            readOnly={isPending}
            required
            {...register("password", { required: "passwordRequired" })}
          />
        </div>
        {failed ? <InputError message={t("signInError")} /> : null}
        <Button type="submit" loading={isPending} typography="prominent">
          {t("signIn")}
        </Button>
      </Form>
      <p role="status" className="sr-only">
        {isPending ? t("signingIn") : ""}
      </p>
    </AccessShell>
  );
}
