import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache } from "react";

import { getViewer } from "@/features/auth/lib/session";
import { isDemoUser } from "@/features/demo/lib/demo";
import { createMembersService } from "@/features/members/services/MembersService";
import { planPath } from "@/lib/urls/paths";
import { AccessShell } from "@/modules/auth/components/AccessShell";
import { InviteView } from "@/modules/planner/invite-view";
import { createSupabaseServerClient } from "@/supabase/server";

type InvitePageProps = { params: Promise<{ token: string }> };

const getInvite = cache((token: string) =>
  createMembersService(createSupabaseServerClient()).getInvite(token)
);

/** Chat apps show this as the preview of the link. Search engines must not list it. */
export async function generateMetadata({ params }: InvitePageProps): Promise<Metadata> {
  const [{ token }, t] = await Promise.all([params, getTranslations()]);
  const invite = await getInvite(token);
  const robots = { index: false, follow: false };
  if (!invite) return { title: t("inviteUnavailable"), robots };

  const title = t("invitePreviewTitle", { title: invite.title });
  const description = invite.inviterName
    ? t("invitePreviewFrom", { name: invite.inviterName })
    : t("invitePreviewDescription");
  return {
    title,
    description,
    robots,
    openGraph: { title, description, siteName: "Turistar", images: invite.coverImage ?? undefined },
  };
}

export default async function InvitePage({ params }: InvitePageProps) {
  const { token } = await params;
  const [invite, viewer] = await Promise.all([getInvite(token), getViewer()]);

  if (!invite) {
    const t = await getTranslations();
    return (
      <AccessShell title={t("inviteUnavailable")} footer={<Link href="/">{t("backHome")}</Link>}>
        <p className="text-pretty text-center text-sm leading-relaxed">{t("inviteUnavailableHelp")}</p>
      </AccessShell>
    );
  }
  if (invite.joinedPlanId) redirect(planPath(invite.joinedPlanId));

  const account = !viewer ? "none" : isDemoUser(viewer.email) ? "demo" : "own";
  return <InviteView invite={invite} token={token} account={account} />;
}
