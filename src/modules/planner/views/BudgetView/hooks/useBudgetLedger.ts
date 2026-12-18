"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import type { BudgetQueryResult, Entry } from "@/features/budget/types";
import { useTRPC } from "@/trpc/client";

export type ExpenseInput = Omit<Entry, "id"> & { id?: string };

export type LoadStatus = "loading" | "ready" | "error-empty" | "error-stale";

export interface BudgetLedger {
  entries: Entry[];
  loadStatus: LoadStatus;
  loadError: unknown;
  isFetching: boolean;
  isBusy: boolean;
  refetch: () => Promise<unknown>;
  saveEntry: (entry: ExpenseInput) => Promise<boolean>;
  removeEntry: (entryId: string) => Promise<boolean>;
}

const EMPTY_ENTRIES: Entry[] = [];

export function useBudgetLedger(planId: string, initialEntries?: Entry[]): BudgetLedger {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const budgetKey = trpc.viewer.budget.get.queryKey({ planId });
  const query = useQuery({
    ...trpc.viewer.budget.get.queryOptions({ planId }),
    ...(initialEntries && { initialData: { budget: 0, entries: initialEntries } }),
  });

  const createMutation = useMutation(trpc.viewer.budget.createEntry.mutationOptions());
  const updateMutation = useMutation(trpc.viewer.budget.updateEntry.mutationOptions());
  const deleteMutation = useMutation(trpc.viewer.budget.deleteEntry.mutationOptions());

  const [isWriting, setIsWriting] = useState(false);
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

    let snapshot: BudgetQueryResult | undefined;
    try {
      await queryClient.cancelQueries({ queryKey: budgetKey });
      snapshot = queryClient.getQueryData(budgetKey);
      apply();
      await persist();
      return true;
    } catch {
      if (snapshot) queryClient.setQueryData(budgetKey, snapshot);
      return false;
    } finally {
      inFlight.current = false;
      setIsWriting(false);
      void queryClient.invalidateQueries({ queryKey: budgetKey });
    }
  }

  function saveEntry(entry: ExpenseInput): Promise<boolean> {
    if (entry.id) {
      const id = entry.id;
      return optimisticWrite(
        () =>
          queryClient.setQueryData(
            budgetKey,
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
        queryClient.setQueryData(
          budgetKey,
          (current) => current && { ...current, entries: [...current.entries, { ...entry, id }] }
        );
      }
    );
  }

  function removeEntry(entryId: string): Promise<boolean> {
    return optimisticWrite(
      () =>
        queryClient.setQueryData(
          budgetKey,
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
    refetch: query.refetch,
    saveEntry,
    removeEntry,
  };
}
