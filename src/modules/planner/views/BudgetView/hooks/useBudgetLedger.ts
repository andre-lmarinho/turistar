"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import type { Entry, EntryInput } from "@/features/budget/types";
import { useTRPC } from "@/trpc/client";

/** An expense from the form. Without an ID, it is a new one. */
export type ExpenseInput = EntryInput & { id?: string };

export type BudgetLedger = ReturnType<typeof useBudgetLedger>;

export function useBudgetLedger(planId: string, initialEntries: Entry[], loadedAt: string) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const entriesKey = trpc.viewer.budget.entries.queryKey({ planId });
  const query = useQuery(
    trpc.viewer.budget.entries.queryOptions(
      { planId },
      // The page can be a copy that the device kept, so entries of an old page are read again.
      { initialData: initialEntries, initialDataUpdatedAt: Date.parse(loadedAt) }
    )
  );

  const createEntry = useMutation(trpc.viewer.budget.createEntry.mutationOptions());
  const updateEntry = useMutation(trpc.viewer.budget.updateEntry.mutationOptions());
  const deleteEntry = useMutation(trpc.viewer.budget.deleteEntry.mutationOptions());

  const [isBusy, setIsBusy] = useState(false);
  const inFlight = useRef(false);

  const setEntries = (change: (entries: Entry[]) => Entry[]) =>
    queryClient.setQueryData(entriesKey, (current) => current && change(current));

  /** Runs one write at a time. Returns whether it was saved, and restores the entries if it was not. */
  async function write(persist: () => Promise<void>): Promise<boolean> {
    if (inFlight.current) return false;
    inFlight.current = true;
    setIsBusy(true);

    await queryClient.cancelQueries({ queryKey: entriesKey });
    const previous = queryClient.getQueryData(entriesKey);
    try {
      await persist();
      return true;
    } catch {
      queryClient.setQueryData(entriesKey, previous);
      return false;
    } finally {
      inFlight.current = false;
      setIsBusy(false);
      void queryClient.invalidateQueries({ queryKey: entriesKey });
    }
  }

  function saveEntry({ id, ...input }: ExpenseInput): Promise<boolean> {
    return write(async () => {
      if (id === undefined) {
        const createdId = await createEntry.mutateAsync({ planId, entry: input });
        setEntries((entries) => [...entries, { ...input, id: createdId }]);
        return;
      }
      const entry = { ...input, id };
      setEntries((entries) => entries.map((item) => (item.id === id ? entry : item)));
      await updateEntry.mutateAsync({ entry });
    });
  }

  function removeEntry(entryId: string): Promise<boolean> {
    return write(async () => {
      setEntries((entries) => entries.filter((item) => item.id !== entryId));
      await deleteEntry.mutateAsync({ entryId });
    });
  }

  return {
    entries: query.data,
    /** The last read failed, so the entries may be out of date. */
    isStale: query.isError,
    isFetching: query.isFetching,
    isBusy,
    refetch: query.refetch,
    saveEntry,
    removeEntry,
  };
}
