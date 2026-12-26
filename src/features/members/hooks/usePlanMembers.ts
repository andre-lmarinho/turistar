"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { HOME_PATH } from "@/lib/urls/paths";
import { useTRPC } from "@/trpc/client";

export function usePlanMembers(planId: string, enabled: boolean) {
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const membersKey = trpc.viewer.members.get.queryKey({ planId });
  const query = useQuery(trpc.viewer.members.get.queryOptions({ planId }, { enabled }));

  const addMutation = useMutation(
    trpc.viewer.members.add.mutationOptions({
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

  const createLinkMutation = useMutation(
    trpc.viewer.members.createInviteLink.mutationOptions({
      onSuccess: ({ inviteToken }) => {
        queryClient.setQueryData(membersKey, (current) => current && { ...current, inviteToken });
      },
    })
  );

  const deleteLinkMutation = useMutation(
    trpc.viewer.members.deleteInviteLink.mutationOptions({
      onSuccess: () => {
        queryClient.setQueryData(membersKey, (current) => current && { ...current, inviteToken: null });
      },
    })
  );

  const leaveMutation = useMutation(
    trpc.viewer.members.leave.mutationOptions({
      onSuccess: () => {
        router.push(HOME_PATH);
        router.refresh();
      },
    })
  );

  return {
    ...query,
    isMutating:
      addMutation.isPending ||
      updateMutation.isPending ||
      removeMutation.isPending ||
      createLinkMutation.isPending ||
      deleteLinkMutation.isPending ||
      leaveMutation.isPending,
    addMember: addMutation,
    updateTier: updateMutation,
    removeMember: removeMutation,
    createInviteLink: createLinkMutation,
    deleteInviteLink: deleteLinkMutation,
    leave: leaveMutation,
  };
}
