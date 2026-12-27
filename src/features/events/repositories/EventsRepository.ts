import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { type Itinerary, ItinerarySchema } from "@/features/activity/types";
import { ApplicationError, SupabaseError } from "@/lib/errors";
import type { Database, Json } from "@/supabase/types";

import type { EventInsert, EventRecord, Snapshot } from "../types";
import { EventRowSchema } from "./eventRow";

const SnapshotRowSchema = z
  .object({
    version: z.number().nonnegative(),
    state: ItinerarySchema,
  })
  .transform(({ version, state }): Snapshot => ({ version, ...state }));

const AppendResultSchema = z
  .object({ version: z.number(), inserted_events: z.array(EventRowSchema) })
  .transform(({ version, inserted_events }) => ({ version, events: inserted_events }));

export type AppendResult = z.infer<typeof AppendResultSchema>;

export class EventsRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async fetchSnapshot(planId: string): Promise<Snapshot> {
    const { data, error } = await this.client
      .from("plan_snapshots")
      .select("version, state")
      .eq("plan_id", planId)
      .maybeSingle();

    if (error) {
      throw new SupabaseError({ operation: "fetchSnapshot", identifiers: { planId }, error });
    }

    // Every plan has a snapshot, so the viewer cannot read this plan, or someone deleted it.
    if (!data) throw new ApplicationError("NOT_FOUND", "Planner not found.", { cause: { planId } });

    return SnapshotRowSchema.parse(data);
  }

  async fetchEvents(planId: string, sinceVersion: number): Promise<EventRecord[]> {
    const { data, error } = await this.client
      .from("plan_events")
      .select("event_id, version, event_type, payload")
      .eq("plan_id", planId)
      .gt("version", sinceVersion)
      .order("version", { ascending: true });

    if (error) {
      throw new SupabaseError({ operation: "fetchEvents", identifiers: { planId, sinceVersion }, error });
    }

    return z.array(EventRowSchema).parse(data);
  }

  /**
   * Appends events when the plan is still at `baseVersion`. Otherwise the database inserts nothing
   * and returns its current version.
   */
  async appendEvents(
    planId: string,
    baseVersion: number,
    events: EventInsert[],
    next?: Itinerary
  ): Promise<AppendResult> {
    const { data, error } = await this.client.rpc("append_plan_events", {
      plan_id: planId,
      base_version: baseVersion,
      events: toJson(events),
      ...(next && { snapshot_state: toJson(next) }),
    });

    if (error) {
      throw new SupabaseError({
        operation: "appendEvents",
        identifiers: { planId, baseVersion, eventCount: events.length },
        error,
      });
    }

    return AppendResultSchema.parse(data);
  }
}

/** Drops the undefined fields, which jsonb cannot hold. */
function toJson(value: unknown): Json {
  return JSON.parse(JSON.stringify(value));
}
