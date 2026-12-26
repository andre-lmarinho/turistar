"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { useTRPC } from "@/trpc/client";
import { Button } from "@/ui/components/button";
import { Tooltip } from "@/ui/components/overlays";

import { MemberAvatars } from "./MemberAvatars";

/** Who is in the trip. A person planning alone sees nothing here. */
export function TripMembers({ planId, onOpen }: { planId: string; onOpen: () => void }) {
  const t = useTranslations();
  const { data } = useQuery(useTRPC().viewer.members.get.queryOptions({ planId }));
  const members = data?.members ?? [];
  if (members.length < 2) return null;

  const names = members.map(({ displayName }) => displayName ?? t("userFallback")).join(", ");

  return (
    <Tooltip content={names}>
      <Button
        variant="ghost"
        aria-label={t("tripMembers", { names })}
        aria-haspopup="dialog"
        className="-my-1 rounded-full p-0.5"
        onClick={onOpen}>
        <MemberAvatars members={members} />
      </Button>
    </Tooltip>
  );
}
