import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { PlanRepository } from "@/features/plan/repositories/PlanRepository";
import { ProfileRepository } from "@/features/profile/repositories/ProfileRepository";
import { ApplicationError } from "@/lib/errors";
import { isUuid } from "@/lib/uuid";
import type { Database } from "@/supabase/types";

import { MembersRepository } from "../repositories/MembersRepository";
import type { PlanInvite, ShareMembersData, ShareTier } from "../types";

/** The database functions behind each change check who may make it. */
export class MembersService {
  constructor(
    private readonly repo: MembersRepository,
    private readonly planRepo: PlanRepository,
    private readonly profileRepo: ProfileRepository
  ) {}

  async getMembers(planId: string): Promise<ShareMembersData> {
    const { ownerId } = await this.requirePlan(planId);
    const [members, inviteToken] = await Promise.all([
      this.repo.fetchMembers(planId),
      this.repo.fetchInviteToken(planId),
    ]);

    if (ownerId && !members.some((member) => member.userId === ownerId)) {
      const owner = await this.profileRepo.fetchProfile(ownerId);
      members.unshift({
        userId: ownerId,
        tier: "admin",
        displayName: owner?.displayName ?? null,
        photoUrl: owner?.photoUrl ?? null,
      });
    }

    return { ownerId, members, inviteToken };
  }

  async createInviteLink(planId: string): Promise<{ inviteToken: string }> {
    await this.requirePlan(planId);
    await this.repo.createInviteLink(planId);
    const inviteToken = await this.repo.fetchInviteToken(planId);
    if (!inviteToken) {
      throw new ApplicationError("CONFLICT", "The invite link was turned off.", { cause: { planId } });
    }
    return { inviteToken };
  }

  async deleteInviteLink(planId: string): Promise<void> {
    await this.requirePlan(planId);
    await this.repo.deleteInviteLink(planId);
  }

  async addMember(planId: string, email: string, tier: ShareTier): Promise<void> {
    await this.requirePlan(planId);
    await this.repo.addMemberByEmail(planId, email, tier);
  }

  async updateMemberTier(planId: string, userId: string, tier: ShareTier): Promise<void> {
    await this.requirePlan(planId);
    await this.repo.updateMemberTier(planId, userId, tier);
  }

  async removeMember(planId: string, userId: string): Promise<void> {
    await this.requirePlan(planId);
    await this.repo.removeMember(planId, userId);
  }

  async leavePlan(planId: string): Promise<void> {
    await this.requirePlan(planId);
    await this.repo.leavePlan(planId);
  }

  /** Null when the link is wrong or no longer works. */
  async getInvite(token: string): Promise<PlanInvite | null> {
    return isUuid(token) ? this.repo.fetchInvite(token) : null;
  }

  async acceptInvite(token: string): Promise<{ planId: string }> {
    const planId = await this.repo.acceptInvite(token);
    if (!planId) throw new ApplicationError("NOT_FOUND", "The invite link no longer works.");
    return { planId };
  }

  private async requirePlan(planId: string) {
    const plan = await this.planRepo.fetchPlanIdentity(planId);
    if (!plan) throw new ApplicationError("NOT_FOUND", "Plan not found.", { cause: { planId } });
    return plan;
  }
}

export function createMembersService(client: SupabaseClient<Database>): MembersService {
  return new MembersService(
    new MembersRepository(client),
    new PlanRepository(client),
    new ProfileRepository(client)
  );
}
