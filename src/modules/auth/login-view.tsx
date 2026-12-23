"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import type { SubmitHandler } from "react-hook-form";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { validEmail } from "@/features/auth/lib/validEmail";
import { signInWithPassword } from "@/features/auth/services/signInWithPassword";
import { buildForgotPasswordHref, buildSignupHref, HOME_PATH } from "@/lib/urls/paths";
import { AccessShell } from "@/modules/auth/components/AccessShell";
import { Button } from "@/ui/components/button";
import { EmailField, Form, InputError, Label, PasswordField } from "@/ui/components/inputs";

const loginSchema = z.object({
  email: z.string().min(1, "emailRequired").refine(validEmail, "emailInvalid"),
  password: z.string().min(1, "passwordRequired"),
});

type LoginValues = z.infer<typeof loginSchema>;

const DEFAULT_VALUES: LoginValues = {
  email: "",
  password: "",
};

export function LoginView({ nextPath }: { nextPath: string | null }) {
  const t = useTranslations();

  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const authPendingRef = useRef(false);

  const formMethods = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: DEFAULT_VALUES,
  });
  const { register, formState } = formMethods;
  const handleSubmit: SubmitHandler<LoginValues> = async (values) => {
    if (authPendingRef.current) return;
    authPendingRef.current = true;
    setPending(true);
    setFailed(false);

    try {
      await signInWithPassword(values);
      router.push(nextPath ?? HOME_PATH);
      router.refresh();
    } catch {
      authPendingRef.current = false;
      setPending(false);
      setFailed(true);
    }
  };

  const isPending = pending || formState.isSubmitting;

  return (
    <AccessShell
      title={t("welcomeBack")}
      footer={
        <Link
          href={buildSignupHref(nextPath)}
          className="text-foreground font-medium hover:underline underline-offset-4">
          {t("createAccount")}
        </Link>
      }>
      <Form
        form={formMethods}
        onSubmit={handleSubmit}
        className="grid gap-6"
        aria-busy={isPending}
        noValidate>
        <EmailField
          label={t("email")}
          placeholder={t("emailPlaceholder")}
          autoComplete="email"
          readOnly={isPending}
          required
          {...register("email")}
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
            {...register("password")}
          />
        </div>
        {failed ? <InputError message={t("signInError")} /> : null}
        <Button type="submit" disabled={isPending} loading={isPending} typography="prominent">
          {t("signIn")}
        </Button>
      </Form>
      <p role="status" className="sr-only">
        {isPending ? t("signingIn") : ""}
      </p>
    </AccessShell>
  );
}
