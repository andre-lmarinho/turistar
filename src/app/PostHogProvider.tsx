"use client";

import { usePathname } from "next/navigation";
import posthog from "posthog-js";
import type { ReactNode } from "react";
import { useEffect } from "react";

import { isDemoUser } from "@/features/demo/lib/demo";
import { POSTHOG_API_HOST } from "@/lib/security/analyticsHosts";
import {
  buildForgotPasswordHref,
  buildLoginHref,
  buildSignupHref,
  DEMO_PATH,
  dashboardPath,
  planPath,
} from "@/lib/urls/paths";
import { supabase } from "@/supabase/client";

const PROJECT_TOKEN = process.env.NEXT_PUBLIC_POSTHUG_PROJECT_TOKEN;

type PageGroup = "auth_home" | "planner";

function getPageGroup(pathname: string): PageGroup | null {
  if (
    [buildSignupHref(), buildLoginHref(), DEMO_PATH].includes(pathname) ||
    pathname.startsWith(buildForgotPasswordHref())
  )
    return "auth_home";
  if (pathname.startsWith(dashboardPath("")) || pathname.startsWith(planPath(""))) return "planner";
  return null;
}

function isAnalyticsDisabled(): boolean {
  return window.localStorage.getItem("turistar.analytics.disabled") === "1";
}

function ensureAnalytics(): boolean {
  if (!PROJECT_TOKEN || isAnalyticsDisabled()) return false;
  if (posthog.__loaded) return true;
  posthog.init(PROJECT_TOKEN, {
    api_host: POSTHOG_API_HOST,
    capture_pageview: false,
    capture_pageleave: true,
  });
  return true;
}

function PageAnalytics() {
  const pathname = usePathname();

  // biome-ignore lint/plugin/no-use-effect: reports each page view and its duration to PostHog.
  useEffect(() => {
    if (!ensureAnalytics()) return;
    const pageGroup = getPageGroup(pathname);
    if (!pageGroup) return;

    const startedAt = Date.now();
    let reported = false;
    posthog.capture("$pageview", { page_group: pageGroup });

    const reportDuration = () => {
      if (reported) return;
      reported = true;
      posthog.capture("page_duration", {
        page_group: pageGroup,
        duration_seconds: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
      });
    };

    window.addEventListener("pagehide", reportDuration);
    return () => {
      reportDuration();
      window.removeEventListener("pagehide", reportDuration);
    };
  }, [pathname]);

  return null;
}

function AccountAnalytics() {
  // biome-ignore lint/plugin/no-use-effect: follows the auth client to identify the account in PostHog.
  useEffect(() => {
    if (!ensureAnalytics()) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) posthog.identify(session.user.id, { is_demo: isDemoUser(session.user.email) });
      // reset() starts a new session, so anonymous visits skip it to keep the landing pageview in the recording.
      else if (posthog.get_property("$user_state") === "identified") posthog.reset();
    });
    return () => subscription.unsubscribe();
  }, []);

  return null;
}

export function PostHogProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <PageAnalytics />
      <AccountAnalytics />
    </>
  );
}
