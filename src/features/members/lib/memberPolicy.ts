import { type ShareMember, type ShareTier, ShareTierSchema } from "../types";

export type MemberAction = ShareTier | "leave" | "remove";

/** What the viewer can do with a member. It always has the current role, and nothing else when they can do nothing. */
export function memberActions({
  member,
  ownerId,
  adminCount,
  viewerUserId,
  canManageMembers,
}: {
  member: ShareMember;
  ownerId: string | null;
  adminCount: number;
  viewerUserId: string;
  canManageMembers: boolean;
}): MemberAction[] {
  const isOwner = ownerId === member.userId;
  const isSelf = viewerUserId === member.userId;
  // The owner is always an admin, and leaves only when another admin can take over the trip.
  const canManage = canManageMembers && !isOwner;
  const canLeave = isSelf && !(isOwner && adminCount <= 1);

  return [
    ...(canManage ? ShareTierSchema.options : [member.tier]),
    ...(canLeave ? (["leave"] as const) : []),
    ...(canManage && !isSelf ? (["remove"] as const) : []),
  ];
}
