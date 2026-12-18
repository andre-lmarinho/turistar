import { act, renderHook, waitFor } from "@testing-library/react";
import { createTRPCWrapper, mockTRPC } from "@tests/utils/trpc";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { BudgetQueryResult, Entry } from "@/features/budget/types";

import { useBudgetLedger } from "./useBudgetLedger";

const api = vi.hoisted(() => ({
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
}));

const entry: Entry = { id: "e1", description: "Lunch", category: "food", amount: 10 };
const BUDGET_PATH = [["viewer", "budget", "get"]];

function renderLedger(initialEntries?: Entry[]) {
  const { wrapper, queryClient } = createTRPCWrapper();
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const hook = renderHook(() => useBudgetLedger("plan-1", initialEntries), { wrapper });
  const cached = () => queryClient.getQueriesData<BudgetQueryResult>({ queryKey: BUDGET_PATH })[0]?.[1];
  return { ...hook, queryClient, invalidate, cached };
}

async function renderReadyLedger() {
  const ledger = renderLedger();
  await waitFor(() => expect(ledger.result.current.loadStatus).toBe("ready"));
  return ledger;
}

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockResolvedValue({ budget: 0, entries: [entry] });
  api.create.mockResolvedValue("e2");
  api.update.mockResolvedValue(undefined);
  api.remove.mockResolvedValue(undefined);
  mockTRPC({
    "viewer.budget.get": api.get,
    "viewer.budget.createEntry": api.create,
    "viewer.budget.updateEntry": api.update,
    "viewer.budget.deleteEntry": api.remove,
  });
});

describe("loadStatus", () => {
  it("is loading when there is no data and no error", () => {
    api.get.mockReturnValue(new Promise(() => {}));
    const { result } = renderLedger();
    expect(result.current.loadStatus).toBe("loading");
  });

  it("is ready when data is present and there is no error", async () => {
    const { result } = await renderReadyLedger();
    expect(result.current.entries).toEqual([entry]);
  });

  it("uses initial entries while the query has no data", () => {
    api.get.mockReturnValue(new Promise(() => {}));
    const { result } = renderLedger([entry]);

    expect(result.current.loadStatus).toBe("ready");
    expect(result.current.entries).toEqual([entry]);
  });

  it("is error-empty when the query failed without data", async () => {
    api.get.mockRejectedValue(new Error("boom"));
    const { result } = renderLedger();
    await waitFor(() => expect(result.current.loadStatus).toBe("error-empty"));
    expect(result.current.entries).toEqual([]);
  });

  it("is error-stale when a refetch failed but previous data remains", async () => {
    const { result } = await renderReadyLedger();
    api.get.mockRejectedValue(new Error("boom"));

    await act(async () => {
      await result.current.refetch();
    });

    await waitFor(() => expect(result.current.loadStatus).toBe("error-stale"));
    expect(result.current.entries).toEqual([entry]);
  });
});

describe("saveEntry", () => {
  it("returns true and writes the created entry to the cache on success", async () => {
    const { result, cached, invalidate } = await renderReadyLedger();
    const input = { description: "Taxi", category: "transport" as const, amount: 5 };
    api.get.mockReturnValue(new Promise(() => {}));

    let saved = false;
    await act(async () => {
      saved = await result.current.saveEntry(input);
    });

    expect(saved).toBe(true);
    expect(api.create).toHaveBeenCalledWith({ planId: "plan-1", payload: input });
    expect(cached()).toEqual({ budget: 0, entries: [entry, { ...input, id: "e2" }] });
    expect(invalidate).toHaveBeenCalled();
  });

  it("updates the matching cached entry on success", async () => {
    const { result, cached } = await renderReadyLedger();
    api.get.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      await result.current.saveEntry({ ...entry, amount: 18 });
    });

    expect(api.update).toHaveBeenCalledWith({ entry: { ...entry, amount: 18 } });
    expect(cached()).toEqual({ budget: 0, entries: [{ ...entry, amount: 18 }] });
  });

  it("restores the cached entry when an update fails", async () => {
    const { result, cached, invalidate } = await renderReadyLedger();
    api.update.mockRejectedValue(new Error("network"));
    api.get.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      expect(await result.current.saveEntry({ ...entry, amount: 18 })).toBe(false);
    });

    expect(cached()).toEqual({ budget: 0, entries: [entry] });
    expect(invalidate).toHaveBeenCalled();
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

    expect(cached()).toEqual({ budget: 0, entries: [entry] });
  });
});

describe("concurrent writes", () => {
  it("ignores a second write while the first is in flight", async () => {
    const { result, invalidate } = await renderReadyLedger();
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
    expect(invalidate).toHaveBeenCalled();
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
    expect(cached()).toEqual({ budget: 0, entries: [] });
  });

  it("restores the cached entry when deletion fails", async () => {
    const { result, cached } = await renderReadyLedger();
    api.remove.mockRejectedValue(new Error("network"));
    api.get.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      expect(await result.current.removeEntry("e1")).toBe(false);
    });

    expect(cached()).toEqual({ budget: 0, entries: [entry] });
  });
});
