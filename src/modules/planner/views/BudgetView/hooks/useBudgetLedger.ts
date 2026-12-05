"use client";

import { useRef, useState } from "react";
import type { BudgetQueryResult, Entry } from "@/features/budget/types";
import { trpc } from "@/trpc/react";

export type ExpenseInput = Omit<Entry, "id"> & { id?: string };

const EMPTY_ENTRIES: Entry[] = [];

export interface BudgetLedger {
  entries: Entry[];
  error: unknown;
  isFetching: boolean;
  isPending: boolean;
  isBusy: boolean;
  saveFailed: boolean;
  refetch: () => Promise<unknown>;
  saveEntry: (entry: Omit<Entry, "id"> & { id?: string }) => Promise<boolean>;
  removeEntry: (entryId: string) => Promise<boolean>;
}

export function useBudgetLedger(planId: string, initialEntries?: Entry[]): BudgetLedger {
  const utils = trpc.useUtils();
  const cache = utils.viewer.budget.get;
  const query = trpc.viewer.budget.get.useQuery(
    { planId },
    { initialData: { budget: 0, entries: initialEntries ?? EMPTY_ENTRIES } }
  );

  const createMutation = trpc.viewer.budget.createEntry.useMutation();
  const updateMutation = trpc.viewer.budget.updateEntry.useMutation();
  const deleteMutation = trpc.viewer.budget.deleteEntry.useMutation();

  const [isWriting, setIsWriting] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const inFlight = useRef(false);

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

  async function removeEntry(entryId: string): Promise<boolean> {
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
    entries: query.data.entries,
    error: query.error,
    isFetching: query.isFetching,
    isPending: query.isPending,
    refetch: query.refetch,
    saveFailed,
    isBusy,
    saveEntry,
    removeEntry,
  };
}
