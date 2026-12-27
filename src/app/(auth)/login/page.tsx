import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirectIfAuthenticated } from "@/features/auth/lib/session";
import { pageTitle } from "@/lib/pageTitle";
import { resolveNextPath } from "@/lib/urls/paths";
import { LoginView } from "@/modules/auth/login-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: pageTitle(t("logIn")) };
}

export default async function LoginRoute({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const nextPath = resolveNextPath(next);

  await redirectIfAuthenticated(nextPath);

  return <LoginView nextPath={nextPath} />;
}
