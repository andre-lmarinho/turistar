"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import type { SubmitHandler } from "react-hook-form";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { signInWithPassword } from "@/features/auth/handlers/signInWithPassword";
import { buildSignupHref, resolveNextPath } from "@/features/auth/lib/redirect";
import { validEmail } from "@/features/auth/utils/validEmail";
import { AccessShell } from "@/modules/auth/components/AccessShell";
import { Button } from "@/ui/components/button/Button";
import { EmailField, Form, PasswordField } from "@/ui/components/form";
import { Spinner } from "@/ui/components/loading/Spinner";

const loginSchema = z.object({
  email: z.string().min(1, "emailRequired").refine(validEmail, "emailInvalid"),
  password: z.string().min(1, "passwordRequired"),
});

type LoginValues = { email: string; password: string };

const DEFAULT_VALUES: LoginValues = {
  email: "",
  password: "",
};

type LoginViewProps = {
  resolveProfile: () => Promise<string>;
  nextPath?: string | null;
};

export function LoginView({ resolveProfile, nextPath }: LoginViewProps) {
  const t = useTranslations();

  const router = useRouter();
  const safeNextPath = resolveNextPath(nextPath);
  const signupHref = buildSignupHref(safeNextPath);
  const forgotPasswordHref = safeNextPath
    ? `/forgot-password?next=${encodeURIComponent(safeNextPath)}`
    : "/forgot-password";
  const [formError, setFormError] = useState<"signInError" | null>(null);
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
    setFormError(null);

    try {
      const { slug } = await signInWithPassword({
        email: values.email,
        password: values.password,
        resolveProfile,
      });

      router.push(safeNextPath ?? `/u/${slug}`);
      router.refresh();
    } catch {
      authPendingRef.current = false;
      setPending(false);
      setFormError("signInError");
    }
  };

  const isPending = pending || formState.isSubmitting;

  return (
    <AccessShell
      title={t("welcomeBack")}
      footer={
        <Link href={signupHref} className="text-foreground hover:underline">
          {t("noAccount")}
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
          <div className="mb-2 flex w-full items-center justify-between gap-2">
            <label htmlFor="login-password" className="text-foreground text-sm font-medium leading-none">
              {t("password")}
            </label>
            <Link
              href={forgotPasswordHref}
              className="text-muted-foreground inline-flex min-h-6 items-center text-sm hover:underline">
              {t("forgotPassword")}
            </Link>
          </div>
          <PasswordField
            id="login-password"
            label=""
            placeholder={t("passwordPlaceholder")}
            autoComplete="current-password"
            readOnly={isPending}
            required
            {...register("password")}
          />
        </div>
        {formError ? (
          <p role="alert" className="text-destructive-text text-sm">
            {t(formError)}
          </p>
        ) : null}
        <Button
          type="submit"
          disabled={isPending}
          aria-disabled={isPending}
          aria-busy={isPending}
          className="min-h-11 gap-2 text-base font-semibold">
          {isPending ? <Spinner className="size-4" /> : null}
          {t("signIn")}
        </Button>
      </Form>
      <p role="status" className="sr-only">
        {isPending ? t("signingIn") : ""}
      </p>
    </AccessShell>
  );
}
