import type { Metadata } from "next";

import { resolveNextPath } from "@/features/auth/lib/redirect";
import { redirectIfAuthenticated } from "@/features/auth/lib/redirectServer";
import { ResetPasswordView } from "@/modules/auth/forgot-password/forgot-password-reset-view";

export const metadata: Metadata = {
  title: "Reset password | Turistar App",
};

export default async function ForgotPasswordResetPage({
  searchParams,
}: {
  searchParams?: Promise<{ next?: string; code?: string; error?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const nextPath = resolveNextPath(resolvedSearchParams?.next);

  // Account settings send this link to people who are signed in. A failed link returns an error to show.
  if (!resolvedSearchParams?.code && !resolvedSearchParams?.error) await redirectIfAuthenticated(nextPath);

  return <ResetPasswordView nextPath={nextPath} />;
}
