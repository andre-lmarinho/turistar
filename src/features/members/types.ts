import { z } from "zod";

import type { DayPlan } from "@/features/activity/types";
import type { Coordinates } from "@/lib/coordinates";

export const ShareTierSchema = z.enum(["admin", "member"]);

export type ShareTier = z.infer<typeof ShareTierSchema>;

export type ShareMember = {
  userId: string;
  tier: ShareTier;
  displayName: string | null;
  photoUrl: string | null;
};

export type ShareMembersData = {
  ownerId: string | null;
  members: ShareMember[];
  /** Null while the invite link is off, and for members who cannot manage it. */
  inviteToken: string | null;
};

/** What a visitor with the invite link sees before joining. The database leaves out costs and notes. */
export type PlanInvite = {
  /** Set when the viewer is already in the trip. */
  joinedPlanId: string | null;
  title: string;
  destination: string | null;
  startDate: string | null;
  endDate: string | null;
  coordinates: Coordinates | null;
  coverImage: string | null;
  inviterName: string | null;
  days: DayPlan[];
};
