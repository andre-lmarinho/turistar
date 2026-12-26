import type { Metadata } from "next";
import { redirectIfAuthenticated } from "@/features/auth/lib/session";
import { pageTitle } from "@/lib/pageTitle";
import { resolveNextPath } from "@/lib/urls/paths";
import { LoginView } from "@/modules/auth/login-view";

export const metadata: Metadata = {
  title: pageTitle("Login"),
};

export default async function LoginRoute({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const nextPath = resolveNextPath(next);

  await redirectIfAuthenticated(nextPath);

  return <LoginView nextPath={nextPath} />;
}
