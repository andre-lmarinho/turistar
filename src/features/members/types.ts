import { z } from "zod";

export const ShareTierSchema = z.enum(["admin", "member"]);

export type ShareTier = z.infer<typeof ShareTierSchema>;

export type ShareMember = {
  userId: string;
  tier: ShareTier;
  displayName: string | null;
};

export type ShareMembersData = {
  ownerId: string | null;
  members: ShareMember[];
};

export type AddMemberResult = Pick<ShareMember, "userId" | "tier">;
