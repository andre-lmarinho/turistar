import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { formatSupabaseError } from "@/lib/errors";
import type { Database } from "@/supabase/types";

import type { TripUpdate } from "../types";

export type PlanIdentity = {
  id: string;
  ownerId: string | null;
};

export type PlanMemberRecord = {
  userId: string;
  tier: string;
};

export type PlanRecord = {
  id: string;
  title: string | null;
  ownerId: string | null;
  budget: number | null;
  startDate: string | null;
  endDate: string | null;
  destinationName: string | null;
  description: string | null;
  coverImage: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type PlanWithMembersRecord = PlanRecord & {
  members: PlanMemberRecord[];
};

export type UserPlannerSummary = {
  id: string;
  title: string;
  destination: string | null;
  startDate: string | null;
  endDate: string | null;
  updatedAt: string | null;
  coverImage: string | null;
};

export type UserDestination = {
  planId: string;
  planTitle: string;
  startDate: string | null;
  endDate: string | null;
  name: string;
  country: string | null;
  lat: number | null;
  lng: number | null;
  activityCount: number;
};

// private row types kept local to the repo; consumers see the mapped *Record types above.

type PlanRow = {
  id: string;
  title: string | null;
  user_id: string | null;
  budget: number | null;
  start_date: string | null;
  end_date: string | null;
  destination_name: string | null;
  description: string | null;
  cover_image: string | null;
  latitude: number | null;
  longitude: number | null;
};

type PlanMemberRow = {
  user_id: string;
  tier: string;
};

type UserPlanSummaryRow = {
  id: string;
  title: string | null;
  destination_name: string | null;
  destination_country: string | null;
  latitude: number | null;
  longitude: number | null;
  start_date: string | null;
  end_date: string | null;
  updated_at: string | null;
  cover_image: string | null;
  activity_count: number | null;
};

export type UserPlanSummaryRecord = {
  id: string;
  title: string | null;
  destination: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  startDate: string | null;
  endDate: string | null;
  updatedAt: string | null;
  coverImage: string | null;
  activityCount: number;
};

function mapPlanRow(row: PlanRow): PlanRecord {
  return {
    id: row.id,
    title: row.title,
    ownerId: row.user_id,
    budget: row.budget,
    startDate: row.start_date,
    endDate: row.end_date,
    destinationName: row.destination_name,
    description: row.description,
    coverImage: row.cover_image,
    latitude: row.latitude,
    longitude: row.longitude,
  };
}

function mapMembers(rows: PlanMemberRow[] | null): PlanMemberRecord[] {
  if (!rows) return [];
  return rows.map((row) => ({ userId: row.user_id, tier: row.tier }));
}

function mapUserPlanSummaryRow(row: UserPlanSummaryRow): UserPlanSummaryRecord {
  return {
    id: row.id,
    title: row.title,
    destination: row.destination_name,
    country: row.destination_country,
    latitude: row.latitude,
    longitude: row.longitude,
    startDate: row.start_date,
    endDate: row.end_date,
    updatedAt: row.updated_at,
    coverImage: row.cover_image,
    activityCount: row.activity_count ?? 0,
  };
}

export class PlanRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async fetchPlanIdentityById(planId: string): Promise<PlanIdentity | null> {
    const { data, error } = await this.client
      .from("plans")
      .select("id, user_id")
      .eq("id", planId)
      .maybeSingle();

    if (error) {
      throw formatSupabaseError({ operation: "fetchPlanIdentityById", identifiers: { planId }, error });
    }

    return data ? { id: data.id, ownerId: data.user_id } : null;
  }

  async fetchPlanIdentityBySlug(slug: string): Promise<PlanIdentity | null> {
    const { data, error } = await this.client
      .from("plans")
      .select("id, user_id")
      .eq("public_slug", slug)
      .maybeSingle();

    if (error) {
      throw formatSupabaseError({ operation: "fetchPlanIdentityBySlug", identifiers: { slug }, error });
    }

    return data ? { id: data.id, ownerId: data.user_id } : null;
  }

  async fetchPlanByIdWithMembers(planId: string): Promise<PlanWithMembersRecord | null> {
    const { data, error } = await this.client
      .from("plans")
      .select(
        "id, title, user_id, budget, start_date, end_date, destination_name, description, cover_image, latitude, longitude, plan_members!left(user_id, tier)"
      )
      .eq("id", planId)
      .maybeSingle();

    if (error) {
      throw formatSupabaseError({ operation: "fetchPlanByIdWithMembers", identifiers: { planId }, error });
    }

    return data ? { ...mapPlanRow(data), members: mapMembers(data.plan_members) } : null;
  }

  async fetchPlanBySlug(slug: string): Promise<PlanWithMembersRecord | null> {
    const { data, error } = await this.client
      .from("plans")
      .select(
        "id, title, user_id, budget, start_date, end_date, destination_name, description, cover_image, latitude, longitude, plan_members!left(user_id, tier)"
      )
      .eq("public_slug", slug)
      .maybeSingle();

    if (error) {
      throw formatSupabaseError({ operation: "fetchPlanBySlug", identifiers: { slug }, error });
    }

    return data ? { ...mapPlanRow(data), members: mapMembers(data.plan_members) } : null;
  }

  async update({ planId, destination, description }: TripUpdate): Promise<void> {
    const { error } = await this.client
      .from("plans")
      .update({
        ...(description !== undefined && { description: description || null }),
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
    if (error) throw formatSupabaseError({ operation: "updatePlan", identifiers: { planId }, error });
  }

  async updatePlanTitle(planId: string, newTitle: string): Promise<void> {
    const { error } = await this.client.rpc("update_plan_title", {
      _plan_id: planId,
      _new_title: newTitle,
    });

    if (error) {
      throw formatSupabaseError({ operation: "updatePlanTitle", identifiers: { planId }, error });
    }
  }

  async fetchUserPlanSummaries(): Promise<UserPlanSummaryRecord[]> {
    const { data, error } = await this.client.rpc("get_user_plan_summaries");
    if (error) {
      throw formatSupabaseError({ operation: "fetchUserPlanSummaries", error });
    }
    return (data ?? []).map(mapUserPlanSummaryRow);
  }

  async delete(planId: string): Promise<void> {
    const { error } = await this.client.from("plans").delete().eq("id", planId);

    if (error) {
      throw formatSupabaseError({ operation: "deletePlan", identifiers: { planId }, error });
    }
  }

  async createPlan(params: {
    title: string;
    destName: string;
    destLat?: number;
    destLong?: number;
    destCountry?: string;
    startDate: string;
    endDate: string;
    userId?: string;
    coverImage?: string;
  }): Promise<{ id: string }> {
    const { data, error } = await this.client.rpc("create_full_plan", {
      _title: params.title,
      _dest_name: params.destName,
      _dest_lat: params.destLat,
      _dest_long: params.destLong,
      _dest_country: params.destCountry,
      _start_date: params.startDate,
      _end_date: params.endDate,
      _user_id: params.userId ?? undefined,
      _cover_image: params.coverImage ?? undefined,
    });

    if (error || !data) {
      const errorMessage =
        error && typeof error === "object" && "message" in error ? String(error.message) : "Unknown error";
      throw new Error(
        `Failed to create plan: operation=createPlan title="${params.title}" destination="${params.destName}" userId=${params.userId ?? "null"} error=${errorMessage}`
      );
    }

    const row = (Array.isArray(data) ? data[0] : data) as { result_plan_id?: string | null } | undefined;

    if (!row?.result_plan_id) {
      throw new Error(
        `Failed to create plan: operation=createPlan title="${params.title}" destination="${params.destName}" userId=${params.userId ?? "null"} error=RPC returned no plan identifiers`
      );
    }

    return { id: row.result_plan_id };
  }
}
