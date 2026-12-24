"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";

import { isSignedOut } from "@/features/auth/lib/isSignedOut";
import { signInWithPassword } from "@/features/auth/services/signInWithPassword";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/features/demo/lib/demo";
import { HOME_PATH } from "@/lib/urls/paths";
import { AccessShell } from "@/modules/auth/components/AccessShell";
import { supabase } from "@/supabase/client";
import { Button, buttonStyles } from "@/ui/components/button";
import { InputError } from "@/ui/components/inputs";

async function hasSession(): Promise<boolean> {
  const { error } = await supabase.auth.getUser();
  if (error && !isSignedOut(error)) throw error;
  return !error;
}

export function DemoView({ ownAccount }: { ownAccount: boolean }) {
  const t = useTranslations();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const started = useRef(false);

  function openDemo() {
    setFailed(false);
    startTransition(async () => {
      try {
        // Another tab may have signed in since this page rendered. Only the explicit choice replaces an account.
        if (ownAccount || !(await hasSession())) {
          await signInWithPassword({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
        }
        startTransition(() => router.refresh());
      } catch {
        setFailed(true);
      }
    });
  }

  function startOnce(node: HTMLElement | null) {
    if (!node || ownAccount || started.current) return;
    started.current = true;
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
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
          {t(ownAccount ? "demoOwnAccount" : "demoDescription")}
        </p>
        {ownAccount && (
          <Link href={HOME_PATH} className={buttonStyles({ typography: "prominent" })}>
            {t("demoKeepAccount")}
          </Link>
        )}
        {failed && <InputError message={t("demoOpenError")} />}
        <Button
          variant={ownAccount ? "ghost" : "primary"}
          className={ownAccount ? "border-border" : undefined}
          typography="prominent"
          disabled={pending}
          loading={pending}
          onClick={openDemo}>
          {t(ownAccount ? "demoSwitchAccount" : failed ? "tryAgain" : "demoOpen")}
        </Button>
      </div>
      <p role="status" className="sr-only">
        {pending ? t("openingDemo") : ""}
      </p>
    </AccessShell>
  );
}
