import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { type DayPlan, DayPlanSchema } from "@/features/activity/types";
import { SupabaseError } from "@/lib/errors";
import type { Database, Json } from "@/supabase/types";

import type { EventInsert, EventRecord, Snapshot } from "../types";
import { EventRowSchema } from "./eventRow";

const SnapshotRowSchema = z
  .object({
    version: z.number().nonnegative(),
    state: z.object({ days: z.array(DayPlanSchema) }),
  })
  .transform(({ version, state }): Snapshot => ({ version, days: state.days }));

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

    return data ? SnapshotRowSchema.parse(data) : { version: 0, days: [] };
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
    nextDays?: DayPlan[]
  ): Promise<AppendResult> {
    const { data, error } = await this.client.rpc("append_plan_events", {
      plan_id: planId,
      base_version: baseVersion,
      events: toJson(events),
      ...(nextDays && { snapshot_state: toJson({ days: nextDays }) }),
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
