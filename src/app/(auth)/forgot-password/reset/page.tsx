import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { redirectIfAuthenticated } from "@/features/auth/lib/session";
import { pageTitle } from "@/lib/pageTitle";
import { resolveNextPath } from "@/lib/urls/paths";
import { ResetPasswordView } from "@/modules/auth/reset-password-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: pageTitle(t("resetPasswordTitle")) };
}

export default async function ForgotPasswordResetPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; code?: string; error?: string }>;
}) {
  const { next, code, error } = await searchParams;
  const nextPath = resolveNextPath(next);

  // Account settings send this link to people who are signed in. A failed link returns an error to show.
  if (!code && !error) await redirectIfAuthenticated(nextPath);

  return <ResetPasswordView nextPath={nextPath} />;
}
