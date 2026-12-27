import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { PlanRepository } from "@/features/plan/repositories/PlanRepository";
import { ApplicationError } from "@/lib/errors";
import { isUuid } from "@/lib/uuid";
import type { Database } from "@/supabase/types";

import { MembersRepository } from "../repositories/MembersRepository";
import type { PlanInvite, ShareMembersData } from "../types";

export class MembersService {
  constructor(
    private readonly repo: MembersRepository,
    private readonly planRepo: PlanRepository
  ) {}

  async getMembers(planId: string): Promise<ShareMembersData> {
    const [plan, members, inviteToken] = await Promise.all([
      this.planRepo.fetchPlanIdentity(planId),
      this.repo.fetchMembers(planId),
      this.repo.fetchInviteToken(planId),
    ]);
    if (!plan) throw new ApplicationError("NOT_FOUND", "Plan not found.", { cause: { planId } });

    return { ownerId: plan.ownerId, members, inviteToken };
  }

  async createInviteLink(planId: string): Promise<{ inviteToken: string }> {
    await this.repo.createInviteLink(planId);
    const inviteToken = await this.repo.fetchInviteToken(planId);
    if (!inviteToken) {
      throw new ApplicationError("CONFLICT", "The invite link was turned off.", { cause: { planId } });
    }
    return { inviteToken };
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
}

export function createMembersService(client: SupabaseClient<Database>): MembersService {
  return new MembersService(new MembersRepository(client), new PlanRepository(client));
}
