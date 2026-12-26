import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { SupabaseError } from "@/lib/errors";
import type { Database } from "@/supabase/types";

import type { NewTrip, TripChanges } from "../types";

type PlanIdentity = {
  id: string;
  ownerId: string | null;
};

type PlanRecord = PlanIdentity & {
  title: string | null;
  destination: string | null;
  description: string | null;
  currency: string;
  startDate: string | null;
  endDate: string | null;
  latitude: number | null;
  longitude: number | null;
  members: { userId: string; tier: Database["public"]["Enums"]["plan_member_tier"] }[];
};

type PlanSummaryRecord = {
  id: string;
  title: string | null;
  destination: string | null;
  country: string | null;
  startDate: string | null;
  endDate: string | null;
  coverImage: string | null;
  activityCount: number;
};

export class PlanRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async fetchPlanIdentity(planId: string): Promise<PlanIdentity | null> {
    const { data, error } = await this.client
      .from("plans")
      .select("id, user_id")
      .eq("id", planId)
      .maybeSingle();

    if (error) {
      throw new SupabaseError({ operation: "fetchPlanIdentity", identifiers: { planId }, error });
    }

    return data && { id: data.id, ownerId: data.user_id };
  }

  async fetchPlan(column: "id" | "public_slug", value: string): Promise<PlanRecord | null> {
    const { data, error } = await this.client
      .from("plans")
      .select(
        "id, title, user_id, start_date, end_date, destination_name, description, currency, latitude, longitude, plan_members!left(user_id, tier)"
      )
      .eq(column, value)
      .maybeSingle();

    if (error) {
      throw new SupabaseError({ operation: "fetchPlan", identifiers: { [column]: value }, error });
    }

    return (
      data && {
        id: data.id,
        ownerId: data.user_id,
        title: data.title,
        destination: data.destination_name,
        description: data.description,
        currency: data.currency,
        startDate: data.start_date,
        endDate: data.end_date,
        latitude: data.latitude,
        longitude: data.longitude,
        members: data.plan_members.map((member) => ({ userId: member.user_id, tier: member.tier })),
      }
    );
  }

  async fetchPlanSummaries(): Promise<PlanSummaryRecord[]> {
    const { data, error } = await this.client.rpc("get_user_plan_summaries");

    if (error) throw new SupabaseError({ operation: "fetchPlanSummaries", error });

    return data.map((row) => ({
      id: row.id,
      title: row.title,
      destination: row.destination_name,
      country: row.destination_country,
      startDate: row.start_date,
      endDate: row.end_date,
      coverImage: row.cover_image,
      activityCount: row.activity_count,
    }));
  }

  async createPlan(
    userId: string,
    { title, destination, startDate, endDate }: NewTrip,
    currency: string,
    coverImage?: string
  ): Promise<string> {
    const { data, error } = await this.client
      .rpc("create_full_plan", {
        _title: title,
        _dest_name: destination.name,
        _dest_lat: destination.latitude,
        _dest_long: destination.longitude,
        _dest_country: destination.country,
        _start_date: startDate,
        _end_date: endDate,
        _user_id: userId,
        _cover_image: coverImage,
        _currency: currency,
      })
      .single();

    if (error) throw new SupabaseError({ operation: "createPlan", identifiers: { userId }, error });

    return data.result_plan_id;
  }

  async updatePlan(
    planId: string,
    { title, destination, description, currency }: TripChanges
  ): Promise<void> {
    const { error } = await this.client
      .from("plans")
      .update({
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description: description || null }),
        ...(currency !== undefined && { currency }),
        ...(destination && {
          destination_name: destination.name,
          destination_country: destination.country ?? null,
          latitude: destination.latitude ?? null,
          longitude: destination.longitude ?? null,
        }),
      })
      .eq("id", planId)
      .select("id")
      .single();

    if (error) throw new SupabaseError({ operation: "updatePlan", identifiers: { planId }, error });
  }

  async deletePlan(planId: string): Promise<void> {
    const { error } = await this.client.from("plans").delete().eq("id", planId);

    if (error) throw new SupabaseError({ operation: "deletePlan", identifiers: { planId }, error });
  }
}
