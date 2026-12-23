import type { ShareMember, ShareTier } from "../types";

export type MemberRowPolicyInput = {
  member: ShareMember;
  ownerId: string | null;
  adminCount: number;
  viewerUserId: string;
  canManageMembers: boolean;
};

type MemberRowPolicy = {
  isOwner: boolean;
  canManageMember: boolean;
  canRemove: boolean;
  canSelfLeave: boolean;
  canSelect: boolean;
  tierOptions: readonly ShareTier[];
};

/**
 * Role rules for one member row: who may change tiers, who may be removed,
 * and when the last admin or the owner may leave.
 */
export function resolveMemberRowPolicy({
  member,
  ownerId,
  adminCount,
  viewerUserId,
  canManageMembers,
}: MemberRowPolicyInput): MemberRowPolicy {
  const isOwner = ownerId === member.userId;
  const isSelf = viewerUserId === member.userId;
  const isAdmin = member.tier === "admin" || isOwner;
  const isLastAdmin = isAdmin && adminCount <= 1;
  const canManageMember = canManageMembers && !isOwner;
  const canSelfLeave = isSelf && !isLastAdmin;

  let tierOptions: readonly ShareTier[] = ["admin", "member"];
  if (isOwner || isLastAdmin) tierOptions = ["admin"];
  else if (!canManageMembers && isSelf) tierOptions = [member.tier];

  return {
    isOwner,
    canManageMember,
    canRemove: canManageMember && !isSelf,
    canSelfLeave,
    canSelect: isOwner ? canSelfLeave : canManageMembers || isSelf,
    tierOptions,
  };
}
