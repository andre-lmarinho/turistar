"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";
import { supabase } from "@/supabase/client";
import { trpc } from "@/trpc/client";
import { Button, buttonStyles } from "@/ui/components/button";
import { cn } from "@/ui/utils/cn";

type Session = { status: "loading" } | { status: "failed" } | { status: "ready"; userId: string | null };

function createSessionStore() {
  let session: Session = { status: "loading" };
  let request = 0;
  let notify = () => {};
  const set = (next: Session) => {
    session = next;
    notify();
  };
  const read = () => {
    const current = ++request;
    if (session.status === "failed") set({ status: "loading" });
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (current === request) set({ status: "ready", userId: data.session?.user?.id ?? null });
      })
      .catch(() => {
        if (current === request) set({ status: "failed" });
      });
  };
  return {
    getSnapshot: () => session,
    retry: read,
    subscribe(listener: () => void) {
      notify = listener;
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, next) => {
        // An auth change supersedes a session snapshot that is still loading.
        request += 1;
        set({ status: "ready", userId: next?.user?.id ?? null });
      });
      read();
      return () => {
        request += 1;
        notify = () => {};
        subscription.unsubscribe();
      };
    },
  };
}

const LOADING: Session = { status: "loading" };

export function DesktopActions() {
  const t = useTranslations();
  const [store] = useState(createSessionStore);
  const session = useSyncExternalStore(store.subscribe, store.getSnapshot, () => LOADING);
  const userId = session.status === "ready" ? session.userId : null;
  const profileUtils = trpc.useUtils();
  const { data: profile, ...profileQuery } = useQuery({
    queryKey: ["navbar-profile", userId],
    enabled: userId !== null,
    retry: false,
    queryFn: () => profileUtils.client.viewer.profile.get.query({}),
  });
  const loading = session.status === "loading" || (userId !== null && !profile && profileQuery.isFetching);
  const failed = session.status === "failed" || profileQuery.isError;

  const destination = profile?.slug ? `/u/${profile.slug}` : null;

  return (
    <div className="ms-auto flex flex-wrap items-center justify-end gap-1 sm:gap-3">
      {loading ? (
        <div role="status" className="h-9 w-40 rounded-md bg-muted motion-safe:animate-pulse">
          <span className="sr-only">{t("loadingDefault")}</span>
        </div>
      ) : destination ? (
        <Link href={destination} className={cn(buttonStyles({ variant: "accent" }))}>
          {t("goToPlanner")}
        </Link>
      ) : failed ? (
        <div>
          <p role="alert" className="sr-only">
            {t("profileLoadFailed")}
          </p>
          <Button
            variant="ghost"
            title={t("profileLoadFailed")}
            onClick={() => (session.status === "failed" ? store.retry() : void profileQuery.refetch())}>
            {t("retry")}
          </Button>
        </div>
      ) : (
        <>
          <Link href="/login" className={cn(buttonStyles({ variant: "ghost" }))}>
            {t("logIn")}
          </Link>
          <Link href="/" className={cn(buttonStyles())}>
            {t("getStarted")}
          </Link>
        </>
      )}
    </div>
  );
}
