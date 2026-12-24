"use client";

import { isAuthSessionMissingError } from "@supabase/supabase-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";

import { signInWithPassword } from "@/features/auth/services/signInWithPassword";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/features/demo/lib/demo";
import { DEMO_PATH, HOME_PATH } from "@/lib/urls/paths";
import { AccessShell } from "@/modules/auth/components/AccessShell";
import { supabase } from "@/supabase/client";
import { Button, buttonStyles } from "@/ui/components/button";
import { InputError } from "@/ui/components/inputs";

type DemoViewProps = {
  status: "signed-out" | "own-account" | "unavailable";
  autoStart?: boolean;
};

async function hasSession(): Promise<boolean> {
  const { error } = await supabase.auth.getUser();
  if (error && !isAuthSessionMissingError(error)) throw error;
  return !error;
}

export function DemoView({ status, autoStart = false }: DemoViewProps) {
  const t = useTranslations();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const autoStarted = useRef(false);

  function openDemo() {
    setFailed(false);
    startTransition(async () => {
      try {
        // Another tab may have signed in since this page rendered. Only the explicit choice replaces an account.
        if (status === "own-account" || !(await hasSession())) {
          await signInWithPassword({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
        }
        startTransition(() => router.refresh());
      } catch {
        setFailed(true);
      }
    });
  }

  function startOnce(node: HTMLElement | null) {
    if (!node || !autoStart || autoStarted.current) return;
    autoStarted.current = true;
    openDemo();
  }

  return (
    <AccessShell
      title={t("demoTitle")}
      footer={
        <Link href="/" className="text-foreground font-medium hover:underline underline-offset-4">
          {t("backHome")}
        </Link>
      }>
      <div ref={startOnce} className="grid gap-4">
        {status === "unavailable" ? (
          <>
            <InputError message={t("demoOpenError")} />
            {/* A full load runs the reset and the trip lookup again. */}
            <a href={DEMO_PATH} className={buttonStyles({ typography: "prominent" })}>
              {t("tryAgain")}
            </a>
          </>
        ) : (
          <>
            <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
              {t(status === "own-account" ? "demoOwnAccount" : "demoDescription")}
            </p>
            {status === "own-account" && (
              <Link href={HOME_PATH} className={buttonStyles({ typography: "prominent" })}>
                {t("demoKeepAccount")}
              </Link>
            )}
            {failed && <InputError message={t("demoOpenError")} />}
            <Button
              variant={status === "own-account" ? "ghost" : "primary"}
              className={status === "own-account" ? "border-border" : undefined}
              typography="prominent"
              disabled={pending}
              loading={pending}
              onClick={openDemo}>
              {t(status === "own-account" ? "demoSwitchAccount" : failed ? "tryAgain" : "demoOpen")}
            </Button>
          </>
        )}
      </div>
      <p role="status" className="sr-only">
        {pending ? t("openingDemo") : ""}
      </p>
    </AccessShell>
  );
}
