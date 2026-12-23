"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { DayPlan } from "@/features/activity/types";
import { useTRPC } from "@/trpc/client";
import {
  acknowledgeEvents,
  type CollaborationQueue,
  catchUp,
  projectPendingDays,
  toEventInserts,
} from "../lib/collaborationEngine";
import { normalizeDays } from "../lib/eventReducer";
import { subscribeToEvents } from "../services/eventsRealtimeClient";
import type { EventRecord, PlanOperation } from "../types";

class VersionGapError extends Error {
  constructor(
    planId: string,
    readonly throughVersion: number
  ) {
    super(
      `Unable to synchronize planner: planId=${planId}, incomplete history through version=${throughVersion}`
    );
  }
}

function createSession(initialDays: DayPlan[]) {
  // The first append creates the days, because a new plan has none on the server.
  const seed = normalizeDays(initialDays);
  const queue: CollaborationQueue = {
    loaded: false,
    confirmed: { days: seed, version: 0 },
    pending: [],
    received: new Map(),
  };
  return {
    seed,
    queue,
    seedRequired: false,
    seedQueued: false,
    active: true,
    generation: 0,
    loading: null as Promise<boolean> | null,
    sending: null as Promise<void> | null,
    error: null as unknown,
  };
}

type Session = ReturnType<typeof createSession>;

function acknowledge(session: Session, events: EventRecord[]) {
  session.queue = acknowledgeEvents(session.queue, events);
  const { received, confirmed } = session.queue;
  if (
    session.error instanceof VersionGapError &&
    received.size === 0 &&
    confirmed.version >= session.error.throughVersion
  ) {
    session.error = null;
  }
}

/** Synchronizes one plan. To show another plan, remount the component with a `key`. */
export function usePlanCollaboration(planId: string, initialDays: DayPlan[]) {
  const [session] = useState(() => createSession(initialDays));
  const [, render] = useReducer((value: number) => value + 1, 0);
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const append = useMutation(trpc.viewer.events.append.mutationOptions());
  const transport = useRef({ trpc, queryClient, append });
  transport.current = { trpc, queryClient, append };

  const flushRef = useRef(() => Promise.resolve());
  const publish = useCallback(() => {
    if (!session.active) return;
    render();
    // Any change can let the queued edits go out, so each one wakes the sender.
    queueMicrotask(() => void flushRef.current());
  }, [session]);

  const load = useCallback((): Promise<boolean> => {
    if (!session.active) return Promise.resolve(false);
    if (session.loading) return session.loading;
    const generation = session.generation;
    const current = () => session.active && session.generation === generation;
    const sinceVersion = session.queue.confirmed.version;
    const request = async () => {
      try {
        const { trpc, queryClient } = transport.current;
        const snapshot = await queryClient.fetchQuery(trpc.viewer.events.snapshot.queryOptions({ planId }));
        // A snapshot alone cannot acknowledge an append whose response was lost.
        const events = await queryClient.fetchQuery(
          trpc.viewer.events.list.queryOptions({
            planId,
            sinceVersion: Math.min(snapshot.version, sinceVersion),
          })
        );
        if (!current()) return false;
        const latest = catchUp(snapshot, events);
        if (!latest) {
          throw new Error(
            `Unable to synchronize planner: planId=${planId}, missing events after version=${snapshot.version}`
          );
        }
        if (latest.version >= session.queue.confirmed.version) {
          session.seedRequired = latest.version === 0 && latest.days.length === 0;
          session.queue.confirmed = session.seedRequired ? { version: 0, days: session.seed } : latest;
        }
        session.queue.loaded = true;
        acknowledge(session, events);
        const { received } = session.queue;
        if (received.size > 0) throw new VersionGapError(planId, Math.max(...received.keys()));
        return true;
      } catch (error) {
        if (
          current() &&
          (!(error instanceof VersionGapError) || !session.error || session.error instanceof VersionGapError)
        ) {
          // A transient gap must not replace an append failure that still requires retry.
          session.error = error;
        }
        return false;
      } finally {
        if (current()) {
          session.loading = null;
          publish();
        }
      }
    };
    session.loading = request();
    publish();
    return session.loading;
  }, [planId, publish, session]);

  const flush = useCallback((): Promise<void> => {
    if (session.sending) return session.sending;
    const { loaded, pending } = session.queue;
    if (!session.active || !loaded || session.loading || session.error || !pending.length) {
      return Promise.resolve();
    }
    const generation = session.generation;
    const current = () => session.active && session.generation === generation;
    const send = async () => {
      let conflicts = 0;
      try {
        while (current() && session.queue.pending.length) {
          if (session.loading && !(await session.loading)) return;
          if (!current() || !session.queue.pending.length) return;
          if (session.seedRequired && !session.seedQueued) {
            const createDays = session.seed.map(
              (day): PlanOperation => ({ type: "day.created", payload: { day } })
            );
            session.queue.pending = [...toEventInserts(createDays), ...session.queue.pending];
            session.seedQueued = true;
          }
          const batch = [...session.queue.pending];
          const baseVersion = session.queue.confirmed.version;
          const response = await transport.current.append.mutateAsync({ planId, baseVersion, events: batch });
          if (!current()) return;
          acknowledge(session, response.events);
          publish();
          if (response.version > session.queue.confirmed.version || session.queue.received.size > 0) {
            if (!(await load())) return;
          }
          const unconfirmed = batch.some((event) =>
            session.queue.pending.some((pending) => pending.id === event.id)
          );
          if (unconfirmed) {
            // The RPC reports version conflicts with an empty event list. Catch up before retrying.
            if (++conflicts > 3 || response.version <= baseVersion) {
              throw new Error(
                `Unable to confirm planner changes: planId=${planId}, baseVersion=${baseVersion}`
              );
            }
            if (!(await load())) return;
          } else {
            conflicts = 0;
          }
        }
      } catch (error) {
        // The queue lives in memory only, so closing the tab loses edits that are still unsent.
        if (current() && session.queue.pending.length) session.error = error;
      } finally {
        if (current()) {
          session.sending = null;
          publish();
        }
      }
    };
    session.sending = send();
    publish();
    return session.sending;
  }, [load, planId, publish, session]);
  flushRef.current = flush;

  // biome-ignore lint/plugin/no-use-effect: keeps the realtime channel open for this plan.
  useEffect(() => {
    session.active = true;
    session.generation += 1;
    const channel = subscribeToEvents(planId, {
      onEvent(event) {
        if (!session.active) return;
        acknowledge(session, [event]);
        publish();
        if (session.queue.loaded && session.queue.received.size > 0) void load();
      },
      onReady() {
        // Events can arrive between a fetch and the subscription, so fetch again.
        const inFlight = session.loading;
        if (inFlight) void inFlight.then(() => session.active && load());
        else void load();
      },
    });
    void load();
    return () => {
      session.active = false;
      session.generation += 1;
      session.loading = null;
      session.sending = null;
      void channel.unsubscribe();
    };
  }, [load, planId, publish, session]);

  const dispatch = useCallback(
    (build: (days: DayPlan[]) => PlanOperation[]) => {
      if (!session.active) return false;
      const operations = build(projectPendingDays(session.queue.confirmed, session.queue.pending));
      if (operations.length === 0) return false;
      session.queue.pending.push(...toEventInserts(operations));
      // Acceptance means queued locally, not confirmed by the server.
      publish();
      return true;
    },
    [publish, session]
  );

  const retryPending = useCallback(async () => {
    if (session.sending) return session.sending;
    // Resolve uncertain writes by ID before resending at a newer base version.
    if (!(await load())) return;
    session.error = null;
    publish();
    await flush();
  }, [flush, load, publish, session]);

  const discardPending = useCallback(() => {
    if (session.sending) return;
    session.queue.pending = [];
    session.seedQueued = false;
    session.error = null;
    publish();
    void load();
  }, [load, publish, session]);

  const { loaded, confirmed, pending } = session.queue;
  return {
    days: projectPendingDays(confirmed, pending),
    dispatch,
    retryPending,
    discardPending,
    hasPendingChanges: pending.length > 0,
    isPending: session.sending !== null,
    isLoading: session.loading !== null || (!loaded && !session.error),
    error: session.error,
  };
}
