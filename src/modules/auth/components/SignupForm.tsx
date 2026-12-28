"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { SubmitHandler } from "react-hook-form";
import { useForm } from "react-hook-form";
import { validEmail } from "@/features/auth/lib/validEmail";
import { MIN_PASSWORD_LENGTH, validPassword } from "@/features/auth/lib/validPassword";
import { registerWithPassword } from "@/features/auth/services/registerWithPassword";
import { normalizeUsername, validUsername } from "@/features/profile/lib/validUsername";
import { buildLoginHref, DEMO_PATH, HOME_PATH, PRIVACY_PATH, TERMS_PATH } from "@/lib/urls/paths";
import { LanguageSelect } from "@/modules/shell/components/LanguageSelect";
import { useTRPC } from "@/trpc/client";
import { Button, buttonStyles } from "@/ui/components/button";
import { Logo, Plane } from "@/ui/components/display";
import { EmailField, Form, InputError, InputField, PasswordField } from "@/ui/components/inputs";
import { cn } from "@/ui/utils/cn";
import styles from "./SignupForm.module.css";

type SignupValues = { username: string; email: string; password: string };

export function SignupForm({
  nextPath,
  isOfficialInstance,
  inviteTitle = null,
}: {
  nextPath: string | null;
  isOfficialInstance: boolean;
  /** The trip this person was invited to. They come to join it, so the form opens without the demo step. */
  inviteTitle?: string | null;
}) {
  const t = useTranslations();
  const router = useRouter();

  const [failed, setFailed] = useState(false);
  const [confirmationRequired, setConfirmationRequired] = useState(false);
  const [showForm, setShowForm] = useState(inviteTitle !== null);
  const createButton = useRef<HTMLButtonElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const latestCheck = useRef(0);
  const usernameStatusId = useId();
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const formMethods = useForm<SignupValues>({
    defaultValues: { username: "", email: "", password: "" },
  });

  const { register, formState, setError, clearErrors, getValues, setFocus, trigger } = formMethods;
  const isPending = formState.isSubmitting || leaving;

  function changeStep(open: boolean) {
    flushSync(() => {
      setFailed(false);
      setConfirmationRequired(false);
      setShowForm(open);
    });
    if (open) setFocus("username");
    else createButton.current?.focus();
  }

  /** Whether the username is free. An answer to an older text or check does not count. */
  async function checkUsername(username: string, shouldFocus: boolean): Promise<boolean> {
    const check = ++latestCheck.current;
    setCheckingUsername(true);
    let error: "usernameTaken" | "usernameCheckFailed" | null = null;
    try {
      const { available } = await queryClient.fetchQuery(
        trpc.public.profile.availability.queryOptions({ username })
      );
      if (!available) error = "usernameTaken";
    } catch {
      error = "usernameCheckFailed";
    }
    if (check !== latestCheck.current) return false;
    setCheckingUsername(false);
    if (error) setError("username", { message: error }, { shouldFocus });
    return error === null;
  }

  const handleSubmit: SubmitHandler<SignupValues> = async (values) => {
    setFailed(false);
    setConfirmationRequired(false);

    const username = normalizeUsername(values.username);
    if (!(await checkUsername(username, true))) return;
    try {
      const result = await registerWithPassword({
        username,
        email: values.email,
        password: values.password,
        nextPath,
      });
      if (result === "needs-confirmation") {
        setConfirmationRequired(true);
        return;
      }
      setLeaving(true);
      router.push(nextPath ?? HOME_PATH);
      router.refresh();
    } catch {
      setFailed(true);
    }
  };

  const usernameField = register("username", {
    required: "usernameRequired",
    validate: (username) => validUsername(username) || "usernameInvalid",
    onBlur: async () => {
      const username = normalizeUsername(getValues("username"));
      if (!isPending && username && (await trigger("username"))) await checkUsername(username, false);
    },
    onChange: () => {
      latestCheck.current++;
      setCheckingUsername(false);
      clearErrors("username");
    },
  });

  return (
    <section className="flex min-w-0 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Logo href="/" />
        <p className="text-sm text-muted-foreground">
          {t.rich("existingAccount", {
            login: (chunks) => (
              <Link
                href={buildLoginHref(nextPath)}
                className="ms-1 inline-flex min-h-9 items-center rounded-md border px-3 font-medium text-foreground hover:bg-muted">
                {chunks}
              </Link>
            ),
          })}
        </p>
      </header>

      <div className="mx-auto my-auto flex w-full max-w-lg flex-col px-6 py-10 sm:px-10">
        {showForm && inviteTitle === null && (
          <Button
            variant="ghost"
            className="-ms-2 mb-4 min-h-9 self-start gap-1.5 ps-1.75 pe-3 leading-none"
            disabled={isPending}
            icon="ChevronLeft"
            iconClassName="shrink-0"
            onClick={() => changeStep(false)}>
            {t("back")}
          </Button>
        )}

        <div className="flex flex-col gap-3">
          <h1 className="font-heading text-balance text-3xl/tight font-semibold tracking-tight sm:text-5xl/tight">
            {inviteTitle === null ? t("startPlanning") : t("signupToJoin", { title: inviteTitle })}
          </h1>
          <p className="text-pretty text-base leading-relaxed text-muted-foreground">
            {t(inviteTitle === null ? "signupDescription" : "signupToJoinDescription")}
          </p>
        </div>

        {showForm ? (
          <Form
            form={formMethods}
            onSubmit={handleSubmit}
            className={`${styles.stepContent} mt-8 grid gap-4`}
            aria-busy={isPending}
            noValidate>
            <div>
              <InputField
                label={t("username")}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-describedby={usernameStatusId}
                readOnly={isPending}
                required
                {...usernameField}
              />
              <p
                id={usernameStatusId}
                role="status"
                className={checkingUsername ? "mt-1 text-sm text-muted-foreground" : "sr-only"}>
                {checkingUsername ? t("checkingUsername") : ""}
              </p>
            </div>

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

            <PasswordField
              label={t("password")}
              placeholder={t("createPasswordPlaceholder")}
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              readOnly={isPending}
              required
              {...register("password", {
                validate: (password) => validPassword(password) || "passwordMinLength",
              })}
            />

            {failed && <InputError message={t("signupError")} />}

            {confirmationRequired && (
              <p role="status" className="text-sm text-muted-foreground">
                {t("signupConfirmation")}
              </p>
            )}

            <Button type="submit" loading={isPending} typography="prominent">
              {t("createAccount")}
            </Button>
          </Form>
        ) : (
          <div className={`${styles.stepContent} mt-8 grid gap-3`}>
            {isOfficialInstance && (
              <Link
                href={DEMO_PATH}
                className={cn(
                  buttonStyles({ variant: "accent", typography: "prominent" }),
                  "bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-300 dark:text-teal-950 dark:hover:bg-teal-200"
                )}>
                <Plane className="size-4" aria-hidden="true" />
                {t("exploreDemo")}
              </Link>
            )}

            <Button
              ref={createButton}
              variant={isOfficialInstance ? "ghost" : "primary"}
              className={isOfficialInstance ? "border-border" : undefined}
              onClick={() => changeStep(true)}>
              {t("createAccount")}
            </Button>
          </div>
        )}

        <p role="status" className="sr-only">
          {isPending ? t("creatingAccount") : ""}
        </p>

        {isOfficialInstance && (
          <p className="mt-8 text-pretty text-sm leading-relaxed text-muted-foreground">
            {t.rich("termsAgreement", {
              terms: (chunks) => (
                <Link href={TERMS_PATH} className="text-foreground underline underline-offset-2">
                  {chunks}
                </Link>
              ),
              privacy: (chunks) => (
                <Link href={PRIVACY_PATH} className="text-foreground underline underline-offset-2">
                  {chunks}
                </Link>
              ),
            })}
          </p>
        )}
      </div>

      <LanguageSelect className="items-start px-5 pb-4 sm:px-8" />
    </section>
  );
}
