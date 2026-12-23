import { act, renderHook, waitFor } from "@testing-library/react";
import { createTRPCWrapper, mockTRPC } from "@tests/utils/trpc";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Entry } from "@/features/budget/types";

import { useBudgetLedger } from "./useBudgetLedger";

const api = vi.hoisted(() => ({
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
}));

const entry: Entry = { id: "e1", description: "Lunch", category: "food", amount: 10 };
const ENTRIES_PATH = [["viewer", "budget", "entries"]];

function renderLedger(initialEntries: Entry[] = [entry]) {
  const { wrapper, queryClient } = createTRPCWrapper();
  const hook = renderHook(() => useBudgetLedger("plan-1", initialEntries), { wrapper });
  const cached = () => queryClient.getQueriesData<Entry[]>({ queryKey: ENTRIES_PATH })[0]?.[1];
  return { ...hook, queryClient, cached };
}

async function renderReadyLedger() {
  const ledger = renderLedger();
  await waitFor(() => expect(ledger.result.current.isFetching).toBe(false));
  return ledger;
}

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockResolvedValue([entry]);
  api.create.mockResolvedValue("e2");
  api.update.mockResolvedValue(undefined);
  api.remove.mockResolvedValue(undefined);
  mockTRPC({
    "viewer.budget.entries": api.get,
    "viewer.budget.createEntry": api.create,
    "viewer.budget.updateEntry": api.update,
    "viewer.budget.deleteEntry": api.remove,
  });
});

it("shows the entries of the page until the server answers", async () => {
  const newer = { ...entry, amount: 12 };
  api.get.mockResolvedValue([newer]);
  const { result } = renderLedger();
  expect(result.current.entries).toEqual([entry]);
  await waitFor(() => expect(result.current.entries).toEqual([newer]));
});

it("keeps the last entries and marks them as stale when a read fails", async () => {
  api.get.mockRejectedValue(new Error("boom"));
  const { result } = renderLedger();
  await waitFor(() => expect(result.current.isStale).toBe(true));
  expect(result.current.entries).toEqual([entry]);
});

describe("saveEntry", () => {
  it("returns true and writes the created entry to the cache on success", async () => {
    const { result, cached } = await renderReadyLedger();
    const input = { description: "Taxi", category: "transport" as const, amount: 5 };
    api.get.mockReturnValue(new Promise(() => {}));

    let saved = false;
    await act(async () => {
      saved = await result.current.saveEntry(input);
    });

    expect(saved).toBe(true);
    expect(api.create).toHaveBeenCalledWith({ planId: "plan-1", entry: input });
    expect(cached()).toEqual([entry, { ...input, id: "e2" }]);
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it("updates the matching cached entry on success", async () => {
    const { result, cached } = await renderReadyLedger();
    api.get.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      await result.current.saveEntry({ ...entry, amount: 18 });
    });

    expect(api.update).toHaveBeenCalledWith({ entry: { ...entry, amount: 18 } });
    expect(cached()).toEqual([{ ...entry, amount: 18 }]);
  });

  it("restores the cached entry when an update fails", async () => {
    const { result, cached } = await renderReadyLedger();
    api.update.mockRejectedValue(new Error("network"));
    api.get.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      expect(await result.current.saveEntry({ ...entry, amount: 18 })).toBe(false);
    });

    expect(cached()).toEqual([entry]);
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it("returns false when creating an entry fails", async () => {
    const { result, cached } = await renderReadyLedger();
    api.create.mockRejectedValue(new Error("network"));
    api.get.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      expect(await result.current.saveEntry({ description: "Taxi", category: "transport", amount: 5 })).toBe(
        false
      );
    });

    expect(cached()).toEqual([entry]);
  });
});

describe("concurrent writes", () => {
  it("ignores a second write while the first is in flight", async () => {
    const { result } = await renderReadyLedger();
    let finish!: () => void;
    api.remove.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)));
    api.get.mockReturnValue(new Promise(() => {}));

    let first!: Promise<boolean>;
    let second!: boolean;
    act(() => {
      first = result.current.removeEntry("e1");
    });
    expect(result.current.isBusy).toBe(true);

    await act(async () => {
      second = await result.current.removeEntry("e1");
    });

    expect(second).toBe(false);
    expect(api.remove).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish();
      await first;
    });

    expect(result.current.isBusy).toBe(false);
    expect(api.get).toHaveBeenCalledTimes(2);
  });
});

describe("removeEntry", () => {
  it("removes the entry from cache on success", async () => {
    const { result, cached } = await renderReadyLedger();
    api.get.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      expect(await result.current.removeEntry("e1")).toBe(true);
    });

    expect(api.remove).toHaveBeenCalledWith({ entryId: "e1" });
    expect(cached()).toEqual([]);
  });

  it("restores the cached entry when deletion fails", async () => {
    const { result, cached } = await renderReadyLedger();
    api.remove.mockRejectedValue(new Error("network"));
    api.get.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      expect(await result.current.removeEntry("e1")).toBe(false);
    });

    expect(cached()).toEqual([entry]);
  });
});
