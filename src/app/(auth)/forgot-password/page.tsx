import type { Metadata } from "next";

import { redirectIfAuthenticated } from "@/features/auth/lib/session";
import { resolveNextPath } from "@/lib/urls/paths";
import { ForgotPasswordView } from "@/modules/auth/forgot-password-view";

export const metadata: Metadata = {
  title: "Forgot your password? | Turistar App",
};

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
