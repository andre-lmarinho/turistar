import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { DayPlanSchema } from "@/features/activity/types";
import { displayTitle } from "@/features/plan/lib/displayTitle";
import { ApplicationError, SupabaseError } from "@/lib/errors";
import { photoUrl } from "@/lib/storage/photoStorage";
import type { Database } from "@/supabase/types";

import type { PlanInvite, ShareMember, ShareTier } from "../types";

export class MembersRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async fetchMembers(planId: string): Promise<ShareMember[]> {
    const { data, error } = await this.client
      .from("plan_members")
      .select("user_id, tier, profiles!plan_members_user_id_fkey(display_name, avatar_url)")
      .eq("plan_id", planId)
      .order("created_at");

    if (error) {
      throw new SupabaseError({ operation: "fetchMembers", identifiers: { planId }, error });
    }

    return data.map((row) => ({
      userId: row.user_id,
      tier: row.tier,
      displayName: row.profiles?.display_name ?? null,
      photoUrl: photoUrl(this.client, row.profiles?.avatar_url),
    }));
  }

  async addMemberByEmail(planId: string, email: string, tier: ShareTier): Promise<void> {
    const { error } = await this.client.rpc("add_plan_member_by_email", {
      _plan_id: planId,
      _email: email,
      _tier: tier,
    });

    if (error?.message.includes("user not registered")) {
      throw new ApplicationError("PRECONDITION_FAILED", "addMemberByEmail: user not registered");
    }
    if (error) {
      throw new SupabaseError({ operation: "addMemberByEmail", identifiers: { planId, tier }, error });
    }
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

  /** Row-level security shows the link to admins only. */
  async fetchInviteToken(planId: string): Promise<string | null> {
    const { data, error } = await this.client
      .from("plan_invite_links")
      .select("token")
      .eq("plan_id", planId)
      .maybeSingle();

    if (error) {
      throw new SupabaseError({ operation: "fetchInviteToken", identifiers: { planId }, error });
    }

    return data?.token ?? null;
  }

  /** Keeps the current link when there is one, so a link that was already sent stays valid. */
  async createInviteLink(planId: string): Promise<void> {
    const { error } = await this.client
      .from("plan_invite_links")
      .upsert({ plan_id: planId }, { onConflict: "plan_id", ignoreDuplicates: true });

    if (error) {
      throw new SupabaseError({ operation: "createInviteLink", identifiers: { planId }, error });
    }
  }

  async deleteInviteLink(planId: string): Promise<void> {
    const { error } = await this.client.from("plan_invite_links").delete().eq("plan_id", planId);

    if (error) {
      throw new SupabaseError({ operation: "deleteInviteLink", identifiers: { planId }, error });
    }
  }

  // The token grants access to the trip, so these errors do not name it.
  async fetchInvite(token: string): Promise<PlanInvite | null> {
    const { data, error } = await this.client.rpc("get_plan_invite", { _token: token }).maybeSingle();

    if (error) throw new SupabaseError({ operation: "fetchInvite", error });

    return (
      data && {
        joinedPlanId: data.joined_plan_id,
        title: displayTitle({ title: data.title, destination: data.destination_name }),
        destination: data.destination_name,
        startDate: data.start_date,
        endDate: data.end_date,
        coordinates:
          data.latitude !== null && data.longitude !== null
            ? { lat: data.latitude, lng: data.longitude }
            : null,
        coverImage: data.cover_image,
        inviterName: data.inviter_name,
        days: z.array(DayPlanSchema).parse(data.days),
      }
    );
  }

  /** Returns the ID of the joined plan, or null when the link no longer works. */
  async acceptInvite(token: string): Promise<string | null> {
    const { data, error } = await this.client.rpc("accept_plan_invite", { _token: token });

    if (error) throw new SupabaseError({ operation: "acceptInvite", error });

    return data;
  }
}
