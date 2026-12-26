"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { useTRPC } from "@/trpc/client";
import { Button } from "@/ui/components/button";
import { Avatar } from "@/ui/components/display";
import { Tooltip } from "@/ui/components/overlays";

const VISIBLE_MEMBERS = 3;

/** Who is in the trip. A person planning alone sees nothing here. */
export function TripMembers({ planId, onOpen }: { planId: string; onOpen: () => void }) {
  const t = useTranslations();
  const { data } = useQuery(useTRPC().viewer.members.get.queryOptions({ planId }));
  const members = data?.members ?? [];
  if (members.length < 2) return null;

  const names = members.map(({ displayName }) => displayName ?? t("userFallback")).join(", ");
  const hidden = members.length - VISIBLE_MEMBERS;

  return (
    <Tooltip content={names}>
      <Button
        variant="ghost"
        aria-label={t("tripMembers", { names })}
        aria-haspopup="dialog"
        className="-my-1 gap-0 -space-x-2 rounded-full p-0.5"
        onClick={onOpen}>
        {members.slice(0, VISIBLE_MEMBERS).map((member) => (
          <span key={member.userId} className="flex rounded-full ring-2 ring-background">
            <Avatar displayName={member.displayName} photoUrl={member.photoUrl} />
          </span>
        ))}
        {hidden > 0 && <span className="ps-3 pe-1 text-muted-foreground tabular-nums">+{hidden}</span>}
      </Button>
    </Tooltip>
  );
}
