"use client";

import { useRef, useState } from "react";
import type { BudgetQueryResult, Entry } from "@/features/budget/types";
import { trpc } from "@/trpc/react";

export type ExpenseInput = Omit<Entry, "id"> & { id?: string };

export type LoadStatus = "loading" | "ready" | "error-empty" | "error-stale";

export interface BudgetLedger {
  entries: Entry[];
  loadStatus: LoadStatus;
  loadError: unknown;
  isFetching: boolean;
  isBusy: boolean;
  saveFailed: boolean;
  refetch: () => Promise<unknown>;
  saveEntry: (entry: ExpenseInput) => Promise<boolean>;
  removeEntry: (entryId: string) => Promise<boolean>;
}

const EMPTY_ENTRIES: Entry[] = [];

export function useBudgetLedger(planId: string, initialEntries?: Entry[]): BudgetLedger {
  const utils = trpc.useUtils();
  const cache = utils.viewer.budget.get;
  const query = trpc.viewer.budget.get.useQuery(
    { planId },
    initialEntries ? { initialData: { budget: 0, entries: initialEntries } } : undefined
  );

  const createMutation = trpc.viewer.budget.createEntry.useMutation();
  const updateMutation = trpc.viewer.budget.updateEntry.useMutation();
  const deleteMutation = trpc.viewer.budget.deleteEntry.useMutation();

  const [isWriting, setIsWriting] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const inFlight = useRef(false);

  const hasData = query.data !== undefined;
  const loadStatus: LoadStatus = query.isError
    ? hasData
      ? "error-stale"
      : "error-empty"
    : hasData
      ? "ready"
      : "loading";

  const isBusy =
    isWriting || createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

  async function optimisticWrite(apply: () => void, persist: () => Promise<void>): Promise<boolean> {
    if (inFlight.current) return false;
    inFlight.current = true;
    setIsWriting(true);
    setSaveFailed(false);

    let snapshot: BudgetQueryResult | undefined;
    try {
      await cache.cancel({ planId });
      snapshot = cache.getData({ planId });
      apply();
      await persist();
      return true;
    } catch {
      if (snapshot) cache.setData({ planId }, snapshot);
      setSaveFailed(true);
      return false;
    } finally {
      inFlight.current = false;
      setIsWriting(false);
      void cache.invalidate({ planId });
    }
  }

  function saveEntry(entry: ExpenseInput): Promise<boolean> {
    if (entry.id) {
      const id = entry.id;
      return optimisticWrite(
        () =>
          cache.setData(
            { planId },
            (current) =>
              current && {
                ...current,
                entries: current.entries.map((item) => (item.id === id ? { ...entry, id } : item)),
              }
          ),
        async () => {
          await updateMutation.mutateAsync({ entry: { ...entry, id } });
        }
      );
    }

    return optimisticWrite(
      () => undefined,
      async () => {
        const id = await createMutation.mutateAsync({ planId, payload: entry });
        cache.setData(
          { planId },
          (current) => current && { ...current, entries: [...current.entries, { ...entry, id }] }
        );
      }
    );
  }

  function removeEntry(entryId: string): Promise<boolean> {
    return optimisticWrite(
      () =>
        cache.setData(
          { planId },
          (current) =>
            current && {
              ...current,
              entries: current.entries.filter((item) => item.id !== entryId),
            }
        ),
      () => deleteMutation.mutateAsync({ entryId }).then(() => undefined)
    );
  }

  return {
    entries: query.data?.entries ?? EMPTY_ENTRIES,
    loadStatus,
    loadError: query.error,
    isFetching: query.isFetching,
    isBusy,
    saveFailed,
    refetch: query.refetch,
    saveEntry,
    removeEntry,
  };
}
