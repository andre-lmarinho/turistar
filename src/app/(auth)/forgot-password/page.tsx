import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { redirectIfAuthenticated } from "@/features/auth/lib/session";
import { pageTitle } from "@/lib/pageTitle";
import { resolveNextPath } from "@/lib/urls/paths";
import { ForgotPasswordView } from "@/modules/auth/forgot-password-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: pageTitle(t("forgotPasswordTitle")) };
}

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const nextPath = resolveNextPath(next);

  await redirectIfAuthenticated(nextPath);

  return <ForgotPasswordView nextPath={nextPath} />;
}
