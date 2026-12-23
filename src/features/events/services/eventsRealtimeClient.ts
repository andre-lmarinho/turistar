"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";

import { supabase } from "@/supabase/client";

import { EventRowSchema } from "../repositories/eventRow";
import type { EventRecord } from "../types";

type EventSubscription = {
  onEvent: (event: EventRecord) => void;
  /** Runs on the first connection and after every reconnection. */
  onReady: () => void;
};

export function subscribeToEvents(planId: string, { onEvent, onReady }: EventSubscription): RealtimeChannel {
  return supabase
    .channel(`plan-events-${planId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "plan_events", filter: `plan_id=eq.${planId}` },
      (payload: { new: unknown }) => {
        const result = EventRowSchema.safeParse(payload.new);
        if (result.success) onEvent(result.data);
        else console.error("Failed to parse event payload:", result.error);
      }
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") onReady();
    });
}
