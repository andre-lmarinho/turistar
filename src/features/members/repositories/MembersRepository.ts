import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { ApplicationError, SupabaseError } from "@/lib/errors";
import type { Database } from "@/supabase/types";

import type { AddMemberResult, ShareMember, ShareTier } from "../types";

export class MembersRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async fetchMembers(planId: string): Promise<ShareMember[]> {
    const { data, error } = await this.client
      .from("plan_members")
      .select("user_id, tier, profiles!plan_members_user_id_fkey(display_name)")
      .eq("plan_id", planId)
      .order("created_at");

    if (error) {
      throw new SupabaseError({ operation: "fetchMembers", identifiers: { planId }, error });
    }

    return data.map((row) => ({
      userId: row.user_id,
      tier: row.tier,
      displayName: row.profiles?.display_name ?? null,
    }));
  }

  async addMemberByEmail(planId: string, email: string, tier: ShareTier): Promise<AddMemberResult> {
    const { data, error } = await this.client
      .rpc("add_plan_member_by_email", { _plan_id: planId, _email: email, _tier: tier })
      .single();

    if (error?.message.includes("user not registered")) {
      throw new ApplicationError("PRECONDITION_FAILED", "addMemberByEmail: user not registered");
    }
    if (error) {
      throw new SupabaseError({ operation: "addMemberByEmail", identifiers: { planId, tier }, error });
    }

    return { userId: data.user_id, tier: data.tier };
  }

  async updateMemberTier(planId: string, userId: string, tier: ShareTier): Promise<void> {
    const { error } = await this.client.rpc("update_plan_member_tier", {
      _plan_id: planId,
      _user_id: userId,
      _tier: tier,
    });

    if (error) {
      throw new SupabaseError({
        operation: "updateMemberTier",
        identifiers: { planId, userId, tier },
        error,
      });
    }
  }

  async removeMember(planId: string, userId: string): Promise<void> {
    const { error } = await this.client.rpc("remove_plan_member", {
      _plan_id: planId,
      _user_id: userId,
    });

    if (error) {
      throw new SupabaseError({
        operation: "removeMember",
        identifiers: { planId, userId },
        error,
      });
    }
  }

  async leavePlan(planId: string): Promise<void> {
    const { error } = await this.client.rpc("leave_plan", {
      _plan_id: planId,
    });

    if (error) {
      throw new SupabaseError({
        operation: "leavePlan",
        identifiers: { planId },
        error,
      });
    }
  }
}
