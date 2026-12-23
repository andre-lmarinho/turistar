"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";

import { buildLoginHref, buildSignupHref, HOME_PATH } from "@/lib/urls/paths";
import { supabase } from "@/supabase/client";
import { buttonStyles } from "@/ui/components/button";

type SessionState = "loading" | "signed-in" | "signed-out";

function createSessionStore() {
  let state: SessionState = "loading";
  return {
    getSnapshot: () => state,
    subscribe(notify: () => void) {
      // The first event reports the stored session.
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        state = session ? "signed-in" : "signed-out";
        notify();
      });
      return () => data.subscription.unsubscribe();
    },
  };
}

export function DesktopActions() {
  const t = useTranslations();
  const [store] = useState(createSessionStore);
  const session = useSyncExternalStore<SessionState>(store.subscribe, store.getSnapshot, () => "loading");

  return (
    <div className="ms-auto flex flex-wrap items-center justify-end gap-1 sm:gap-3">
      {session === "loading" ? (
        <div role="status" className="h-9 w-40 rounded-md bg-muted motion-safe:animate-pulse">
          <span className="sr-only">{t("loadingDefault")}</span>
        </div>
      ) : session === "signed-in" ? (
        <Link href={HOME_PATH} className={buttonStyles({ variant: "accent" })}>
          {t("goToPlanner")}
        </Link>
      ) : (
        <>
          <Link href={buildLoginHref()} className={buttonStyles({ variant: "ghost" })}>
            {t("logIn")}
          </Link>
          <Link href={buildSignupHref()} className={buttonStyles()}>
            {t("getStarted")}
          </Link>
        </>
      )}
    </div>
  );
}
