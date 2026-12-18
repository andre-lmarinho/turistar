"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { useTRPC } from "@/trpc/client";

// Leaving resets the cache instead of invalidating it: the viewer no longer has access to the plan.
export function usePlanMembers(planId: string, enabled: boolean) {
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const membersKey = trpc.viewer.members.get.queryKey({ planId });
  const query = useQuery(trpc.viewer.members.get.queryOptions({ planId }, { enabled }));

  const addMutation = useMutation(
    trpc.viewer.members.add.mutationOptions({
      onSuccess: (result) => {
        queryClient.setQueryData(membersKey, (current) => {
          if (!current || current.members.some((member) => member.userId === result.userId)) return current;
          return {
            ...current,
            members: [
              ...current.members,
              {
                userId: result.userId,
                tier: result.tier,
                slug: null,
                displayName: null,
                avatarUrl: null,
              },
            ],
          };
        });
      },
      onSettled: () => queryClient.invalidateQueries({ queryKey: membersKey }),
    })
  );

  const updateMutation = useMutation(
    trpc.viewer.members.update.mutationOptions({
      onMutate: async ({ userId, tier }) => {
        await queryClient.cancelQueries({ queryKey: membersKey });
        const previous = queryClient.getQueryData(membersKey);
        queryClient.setQueryData(membersKey, (current) => {
          if (!current) return current;
          return {
            ...current,
            members: current.members.map((member) =>
              member.userId === userId ? { ...member, tier } : member
            ),
          };
        });
        return { previous };
      },
      onError: (_error, _input, context) => {
        if (context?.previous) {
          queryClient.setQueryData(membersKey, context.previous);
        }
      },
      onSettled: () => queryClient.invalidateQueries({ queryKey: membersKey }),
    })
  );

  const removeMutation = useMutation(
    trpc.viewer.members.remove.mutationOptions({
      onSuccess: (_result, { userId }) => {
        queryClient.setQueryData(
          membersKey,
          (current) =>
            current && { ...current, members: current.members.filter((member) => member.userId !== userId) }
        );
      },
      onSettled: () => queryClient.invalidateQueries({ queryKey: membersKey }),
    })
  );

  const leaveMutation = useMutation(
    trpc.viewer.members.leave.mutationOptions({
      onSuccess: (redirectTo) => {
        router.push(redirectTo);
        router.refresh();
        void queryClient.resetQueries({ queryKey: membersKey });
      },
    })
  );

  return {
    ...query,
    isMutating:
      addMutation.isPending ||
      updateMutation.isPending ||
      removeMutation.isPending ||
      leaveMutation.isPending,
    addMember: addMutation,
    updateTier: updateMutation,
    removeMember: removeMutation,
    leave: leaveMutation,
  };
}
