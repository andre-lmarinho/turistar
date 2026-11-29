"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import type { SubmitHandler } from "react-hook-form";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { registerWithPassword } from "@/features/auth/handlers/registerWithPassword";
import { buildEmailRedirectUrl, buildLoginHref, resolveNextPath } from "@/features/auth/lib/redirect";
import { validEmail } from "@/features/auth/utils/validEmail";
import { MIN_PASSWORD_LENGTH, validPassword } from "@/features/auth/utils/validPassword";
import { demoSignIn } from "@/features/demo/lib/demoSignIn";
import { normalizeUsername, validUsername } from "@/features/profile/utils/validUsername";
import { LanguageSelect } from "@/modules/auth/components/LanguageSelect";
import { trpc } from "@/trpc/react";
import { Button } from "@/ui/components/button/Button";
import { EmailField, Form, PasswordField, TextField } from "@/ui/components/form";
import type { LucideIcon } from "@/ui/components/icon/lucide-icons";
import { ChevronLeft, Kanban, LandPlot, Plane } from "@/ui/components/icon/lucide-icons";
import { Spinner } from "@/ui/components/loading/Spinner";
import { Logo } from "@/ui/components/logo/Logo";

import alps from "./media/alps.webp";
import coast from "./media/coast.webp";
import kyoto from "./media/kyoto.webp";
import mountains from "./media/mountains.webp";
import paris from "./media/paris.webp";
import venice from "./media/venice.webp";

const travelPhotos = [paris, mountains, kyoto, alps, venice, coast];

const signupSchema = z.object({
  username: z.string().min(1, "usernameRequired").refine(validUsername, "usernameInvalid"),
  email: z.string().min(1, "emailRequired").refine(validEmail, "emailInvalid"),
  password: z.string().refine(validPassword, "passwordMinLength"),
});

type SignupValues = { username: string; email: string; password: string };

const DEFAULT_VALUES: SignupValues = {
  username: "",
  email: "",
  password: "",
};

type SignupViewProps = {
  finalizeProfile: () => Promise<string>;
  nextPath?: string | null;
};

type SignupFeature = {
  Icon: LucideIcon;
  title: "itineraryFeatureTitle" | "organizeFeatureTitle" | "overviewFeatureTitle";
  description: "itineraryFeatureDescription" | "organizeFeatureDescription" | "overviewFeatureDescription";
};

const FEATURES: SignupFeature[] = [
  {
    Icon: Plane,
    title: "itineraryFeatureTitle",
    description: "itineraryFeatureDescription",
  },
  {
    Icon: Kanban,
    title: "organizeFeatureTitle",
    description: "organizeFeatureDescription",
  },
  {
    Icon: LandPlot,
    title: "overviewFeatureTitle",
    description: "overviewFeatureDescription",
  },
];

export function SignupView({ finalizeProfile, nextPath }: SignupViewProps) {
  const t = useTranslations();

  const router = useRouter();
  const safeNextPath = resolveNextPath(nextPath);
  const loginHref = buildLoginHref(safeNextPath);
  const [formError, setFormError] = useState<"signupError" | "signInError" | null>(null);
  const [confirmationRequired, setConfirmationRequired] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const createButton = useRef<HTMLButtonElement>(null);
  const changedStep = useRef(false);
  const [pendingAction, setPendingAction] = useState<"signup" | "demo" | null>(null);
  const authPendingRef = useRef(false);
  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking">("idle");
  const usernameCheckIdRef = useRef(0);
  const usernameStatusId = useId();
  const profileUtils = trpc.useUtils();

  const formMethods = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: DEFAULT_VALUES,
  });
  const { register, formState, setError, clearErrors, getValues, setFocus } = formMethods;

  useEffect(() => {
    if (!changedStep.current) return;
    if (showForm) setFocus("username");
    else createButton.current?.focus();
  }, [showForm, setFocus]);

  function changeStep(open: boolean) {
    if (authPendingRef.current) return;
    changedStep.current = true;
    setFormError(null);
    setConfirmationRequired(false);
    setShowForm(open);
  }

  async function checkUsername(rawUsername: string, focusError = false): Promise<boolean> {
    const checkId = ++usernameCheckIdRef.current;
    const normalized = normalizeUsername(rawUsername);

    if (!normalized) {
      setUsernameStatus("idle");
      clearErrors("username");
      return false;
    }

    if (!validUsername(normalized)) {
      setUsernameStatus("idle");
      setError("username", { message: "usernameInvalid" }, { shouldFocus: focusError });
      return false;
    }

    setUsernameStatus("checking");
    clearErrors("username");

    try {
      const { available } = await profileUtils.public.profile.availability.fetch({ username: normalized });

      const currentNormalized = normalizeUsername(getValues("username") ?? "");
      if (currentNormalized !== normalized || checkId !== usernameCheckIdRef.current) {
        return false;
      }

      if (available) {
        setUsernameStatus("idle");
        clearErrors("username");
        return true;
      }

      setUsernameStatus("idle");
      setError("username", { message: "usernameTaken" }, { shouldFocus: focusError });
      return false;
    } catch {
      if (checkId !== usernameCheckIdRef.current) return false;
      setUsernameStatus("idle");
      setError("username", { message: "usernameCheckFailed" }, { shouldFocus: focusError });
      return false;
    }
  }

  const handleSubmit: SubmitHandler<SignupValues> = async (values) => {
    if (authPendingRef.current) return;
    authPendingRef.current = true;
    setPendingAction("signup");
    setFormError(null);
    setConfirmationRequired(false);

    try {
      const isAvailable = await checkUsername(values.username, true);
      if (!isAvailable) {
        authPendingRef.current = false;
        setPendingAction(null);
        return;
      }

      const emailRedirectTo = buildEmailRedirectUrl(safeNextPath, window.location.origin);
      const result = await registerWithPassword({
        username: normalizeUsername(values.username),
        email: values.email,
        password: values.password,
        finalizeProfile,
        emailRedirectTo,
      });

      if (result.status === "needs-confirmation") {
        setConfirmationRequired(true);
        authPendingRef.current = false;
        setPendingAction(null);
        return;
      }

      router.push(safeNextPath ?? `/u/${result.slug}`);
      router.refresh();
    } catch {
      authPendingRef.current = false;
      setPendingAction(null);
      setFormError("signupError");
    }
  };

  const isPending = pendingAction !== null || formState.isSubmitting;

  const handleDemo = async () => {
    if (authPendingRef.current || formState.isSubmitting) return;

    authPendingRef.current = true;
    setFormError(null);
    setConfirmationRequired(false);
    setPendingAction("demo");
    try {
      const slug = await demoSignIn(finalizeProfile);
      router.push(`/u/${slug}`);
      router.refresh();
    } catch {
      authPendingRef.current = false;
      setPendingAction(null);
      setFormError("signInError");
    }
  };

  const usernameField = register("username", {
    onBlur: () => {
      if (authPendingRef.current) return;
      void checkUsername(getValues("username") ?? "");
    },
    onChange: () => {
      usernameCheckIdRef.current++;
      setUsernameStatus("idle");
      clearErrors("username");
    },
  });

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="outline-none grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
      <section className="flex flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <Logo href="/" />
          <p className="text-muted-foreground text-sm">
            {t.rich("existingAccount", {
              login: (chunks) => (
                <Link
                  href={loginHref}
                  className="ml-1 inline-flex min-h-9 items-center rounded-lg border px-3 font-medium text-foreground hover:bg-muted">
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </header>
        <div className="mx-auto my-auto flex w-full max-w-lg flex-col px-6 py-8 sm:px-10">
          {showForm && (
            <Button
              variant="ghost"
              className="-ms-2 mb-4 min-h-9 self-start gap-1.5 ps-1.75 pe-3 leading-none"
              disabled={isPending}
              onClick={() => changeStep(false)}>
              <ChevronLeft aria-hidden="true" className="size-4 shrink-0" />
              {t("back")}
            </Button>
          )}
          <div className="flex flex-col gap-2">
            <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
              {t("startPlanning")}
            </h1>
            <p className="text-muted-foreground text-base font-medium">{t("signupDescription")}</p>
          </div>
          {showForm ? (
            <Form
              form={formMethods}
              onSubmit={handleSubmit}
              className="mt-7 grid gap-4"
              aria-busy={isPending}
              noValidate>
              <div className="relative">
                <TextField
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
                  className={
                    usernameStatus === "checking"
                      ? "absolute top-0 right-0 text-muted-foreground text-xs"
                      : "sr-only"
                  }>
                  {usernameStatus === "checking" ? t("checkingUsername") : ""}
                </p>
              </div>
              <EmailField
                label={t("email")}
                placeholder={t("emailPlaceholder")}
                autoComplete="email"
                readOnly={isPending}
                required
                {...register("email")}
              />
              <PasswordField
                label={t("password")}
                placeholder={t("createPasswordPlaceholder")}
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                readOnly={isPending}
                required
                {...register("password")}
              />
              {formError ? (
                <p role="alert" className="text-destructive-text text-sm">
                  {t(formError)}
                </p>
              ) : null}
              {confirmationRequired ? (
                <p role="status" className="text-muted-foreground text-sm">
                  {t("signupConfirmation")}
                </p>
              ) : null}
              <Button
                type="submit"
                disabled={isPending}
                aria-disabled={isPending}
                aria-busy={pendingAction === "signup"}
                className="min-h-11 gap-2 text-base font-semibold">
                {pendingAction === "signup" ? <Spinner className="size-4" /> : null}
                {t("createAccount")}
              </Button>
            </Form>
          ) : (
            <div className="mt-7 grid gap-3">
              <Button
                variant="accent"
                onClick={handleDemo}
                disabled={isPending}
                aria-disabled={isPending}
                aria-busy={pendingAction === "demo"}
                className="min-h-11 bg-teal-700 text-base font-semibold text-white hover:bg-teal-800 dark:bg-teal-300 dark:text-teal-950 dark:hover:bg-teal-200">
                {pendingAction === "demo" ? (
                  <Spinner className="size-4" />
                ) : (
                  <Plane className="size-4" aria-hidden="true" />
                )}
                {t("exploreDemo")}
              </Button>
              <Button
                ref={createButton}
                variant="ghost"
                className="min-h-11 border-border"
                disabled={isPending}
                aria-disabled={isPending}
                onClick={() => changeStep(true)}>
                {t("createAccount")}
              </Button>
              {formError && (
                <p role="alert" className="text-sm text-destructive-text">
                  {t(formError)}
                </p>
              )}
            </div>
          )}
          <p role="status" className="sr-only">
            {pendingAction === "demo"
              ? t("openingDemo")
              : pendingAction === "signup"
                ? t("creatingAccount")
                : ""}
          </p>
          <div className="text-muted-foreground mt-10 flex h-full flex-col justify-end pb-6 text-sm">
            <p>
              {t.rich("termsAgreement", {
                terms: (chunks) => (
                  <Link href="/terms" className="text-foreground hover:underline">
                    {chunks}
                  </Link>
                ),
                privacy: (chunks) => (
                  <Link href="/privacy" className="text-foreground hover:underline">
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          </div>
        </div>
        <LanguageSelect className="flex flex-col items-start px-5 pb-4 sm:px-8" />
      </section>
      <aside className="m-3 hidden overflow-hidden rounded-2xl bg-muted p-3 lg:flex lg:flex-col">
        <div aria-hidden="true" className="relative min-h-96 flex-1 overflow-hidden rounded-lg">
          <div className="absolute -inset-y-6 inset-x-1 grid grid-cols-2 2xl:grid-cols-3 grid-rows-2 gap-3">
            {travelPhotos.map((photo) => (
              <div
                key={photo.src}
                className="relative overflow-hidden rounded-sm border-[6px] border-b-22 border-white bg-white odd:-rotate-1 even:rotate-1">
                <Image src={photo} sizes="17vw" fill alt="" className="object-cover" />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-4 rounded-xl bg-card p-5">
          {FEATURES.map(({ Icon, title, description }) => (
            <div key={title} className="mb-8 flex max-w-52 flex-col leading-none sm:mb-0">
              <div className="mb-2 grid gap-2">
                <Icon className="size-4" aria-hidden="true" />
                <span className="text-sm font-medium">{t(title)}</span>
              </div>
              <div className="text-muted-foreground text-sm">
                <p>{t(description)}</p>
              </div>
            </div>
          ))}
        </div>
      </aside>
    </main>
  );
}
