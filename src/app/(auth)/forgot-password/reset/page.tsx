import type { Metadata } from "next";

import { redirectIfAuthenticated } from "@/features/auth/lib/session";
import { pageTitle } from "@/lib/pageTitle";
import { resolveNextPath } from "@/lib/urls/paths";
import { ResetPasswordView } from "@/modules/auth/reset-password-view";

export const metadata: Metadata = {
  title: pageTitle("Reset password"),
};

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
