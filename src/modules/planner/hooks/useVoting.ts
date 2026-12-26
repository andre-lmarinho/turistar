"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import type { Activity } from "@/features/activity/types";
import type { ShareMember } from "@/features/members/types";
import { useTRPC } from "@/trpc/client";

import type { usePlannerDocument } from "./usePlannerDocument";

export type Voting = {
  viewerId: string;
  /** Someone who left the trip no longer counts. */
  votersOf: (idea: Activity) => ShareMember[];
  onVote: (ideaId: string, wants: boolean) => void;
};

type VotingOptions = Pick<ReturnType<typeof usePlannerDocument>, "ideas" | "updateActivity"> & {
  planId: string;
  viewerId: string;
  enabled: boolean;
};

/** Puts the ideas with the most votes first. A person planning alone has no voting, and keeps their order. */
export function useVoting({ planId, viewerId, ideas, updateActivity, enabled }: VotingOptions) {
  const { data } = useQuery(useTRPC().viewer.members.get.queryOptions({ planId }, { enabled }));
  const members = data?.members;

  return useMemo((): { ideas: Activity[]; voting?: Voting } => {
    if (!members || members.length < 2) return { ideas };
    const votersOf = ({ votes }: Activity) => members.filter(({ userId }) => votes?.[userId]);
    return {
      ideas: ideas.toSorted((a, b) => votersOf(b).length - votersOf(a).length),
      voting: {
        viewerId,
        votersOf,
        onVote: (ideaId, wants) => updateActivity(ideaId, { votes: { [viewerId]: wants } }),
      },
    };
  }, [members, ideas, viewerId, updateActivity]);
}
