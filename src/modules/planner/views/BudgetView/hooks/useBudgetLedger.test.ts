import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Entry } from "@/features/budget/types";

import { useBudgetLedger } from "./useBudgetLedger";

const queryState = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
  cacheData: undefined as unknown,
}));

const query = vi.hoisted(() => ({
  useQuery: vi.fn(),
}));

const cache = vi.hoisted(() => ({
  cancel: vi.fn(),
  getData: vi.fn(),
  setData: vi.fn(),
  invalidate: vi.fn(),
}));

const mutations = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/trpc/react", () => ({
  trpc: {
    useUtils: () => ({ viewer: { budget: { get: cache } } }),
    viewer: {
      budget: {
        get: query,
        createEntry: { useMutation: () => ({ mutateAsync: mutations.create, isPending: false }) },
        updateEntry: { useMutation: () => ({ mutateAsync: mutations.update, isPending: false }) },
        deleteEntry: { useMutation: () => ({ mutateAsync: mutations.remove, isPending: false }) },
      },
    },
  },
}));

const entry: Entry = { id: "e1", description: "Lunch", category: "food", amount: 10 };

function setQuery(
  partial: Partial<{ data: unknown; error: unknown; isError: boolean; isFetching: boolean }>
) {
  queryState.current = {
    data: undefined,
    error: null,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
    ...partial,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  const initialData = { budget: 0, entries: [entry] };
  setQuery({ data: initialData });
  queryState.cacheData = initialData;
  query.useQuery.mockImplementation((_input, options) => {
    const result = queryState.current;
    return result.data === undefined && options?.initialData
      ? { ...result, data: options.initialData }
      : result;
  });
  cache.cancel.mockResolvedValue(undefined);
  cache.getData.mockImplementation(() => queryState.cacheData);
  cache.setData.mockImplementation((_input, updater) => {
    queryState.cacheData = typeof updater === "function" ? updater(queryState.cacheData) : updater;
    return queryState.cacheData;
  });
  cache.invalidate.mockResolvedValue(undefined);
  mutations.create.mockResolvedValue("e2");
  mutations.update.mockResolvedValue(undefined);
  mutations.remove.mockResolvedValue(undefined);
});

describe("loadStatus", () => {
  it("is loading when there is no data and no error", () => {
    setQuery({ data: undefined });
    const { result } = renderHook(() => useBudgetLedger("plan-1"));
    expect(result.current.loadStatus).toBe("loading");
  });

  it("is ready when data is present and there is no error", () => {
    const { result } = renderHook(() => useBudgetLedger("plan-1"));
    expect(result.current.loadStatus).toBe("ready");
  });

  it("uses initial entries while the query has no data", () => {
    setQuery({ data: undefined });
    const { result } = renderHook(() => useBudgetLedger("plan-1", [entry]));

    expect(result.current.loadStatus).toBe("ready");
    expect(result.current.entries).toEqual([entry]);
    expect(query.useQuery).toHaveBeenCalledWith(
      { planId: "plan-1" },
      { initialData: { budget: 0, entries: [entry] } }
    );
  });

  it("is error-empty when the query failed without data", () => {
    setQuery({ data: undefined, isError: true, error: new Error("boom") });
    const { result } = renderHook(() => useBudgetLedger("plan-1"));
    expect(result.current.loadStatus).toBe("error-empty");
    expect(result.current.entries).toEqual([]);
  });

  it("is error-stale when a refetch failed but previous data remains", () => {
    setQuery({ data: { budget: 0, entries: [entry] }, isError: true, error: new Error("boom") });
    const { result } = renderHook(() => useBudgetLedger("plan-1"));
    expect(result.current.loadStatus).toBe("error-stale");
    expect(result.current.entries).toEqual([entry]);
  });
});

describe("saveEntry", () => {
  it("returns true and writes the created entry to the cache on success", async () => {
    const { result } = renderHook(() => useBudgetLedger("plan-1"));
    const input = { description: "Taxi", category: "transport" as const, amount: 5 };

    let saved = false;
    await act(async () => {
      saved = await result.current.saveEntry(input);
    });

    expect(saved).toBe(true);
    expect(mutations.create).toHaveBeenCalledWith({ planId: "plan-1", payload: input });
    expect(queryState.cacheData).toEqual({ budget: 0, entries: [entry, { ...input, id: "e2" }] });
    expect(cache.invalidate).toHaveBeenCalledWith({ planId: "plan-1" });
  });

  it("updates the matching cached entry on success", async () => {
    const { result } = renderHook(() => useBudgetLedger("plan-1"));

    await act(async () => {
      await result.current.saveEntry({ ...entry, amount: 18 });
    });

    expect(mutations.update).toHaveBeenCalledWith({ entry: { ...entry, amount: 18 } });
    expect(queryState.cacheData).toEqual({ budget: 0, entries: [{ ...entry, amount: 18 }] });
  });

  it("restores the cached entry and exposes saveFailed when an update fails", async () => {
    const snapshot = { budget: 0, entries: [entry] };
    mutations.update.mockRejectedValue(new Error("network"));
    const { result } = renderHook(() => useBudgetLedger("plan-1"));

    await act(async () => {
      expect(await result.current.saveEntry({ ...entry, amount: 18 })).toBe(false);
    });

    expect(queryState.cacheData).toEqual(snapshot);
    expect(result.current.saveFailed).toBe(true);
    expect(cache.invalidate).toHaveBeenCalledWith({ planId: "plan-1" });
  });

  it("returns false and exposes saveFailed when creating an entry fails", async () => {
    mutations.create.mockRejectedValue(new Error("network"));
    const { result } = renderHook(() => useBudgetLedger("plan-1"));

    await act(async () => {
      expect(await result.current.saveEntry({ description: "Taxi", category: "transport", amount: 5 })).toBe(
        false
      );
    });

    expect(queryState.cacheData).toEqual({ budget: 0, entries: [entry] });
    expect(result.current.saveFailed).toBe(true);
  });

  it("resets saveFailed when the next write starts", async () => {
    mutations.create.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce("e2");
    const { result } = renderHook(() => useBudgetLedger("plan-1"));
    const input = { description: "Taxi", category: "transport" as const, amount: 5 };

    await act(async () => {
      await result.current.saveEntry(input);
    });
    expect(result.current.saveFailed).toBe(true);

    await act(async () => {
      await result.current.saveEntry(input);
    });
    await waitFor(() => expect(result.current.saveFailed).toBe(false));
  });
});

describe("concurrent writes", () => {
  it("ignores a second write while the first is in flight", async () => {
    let finish!: () => void;
    mutations.remove.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)));
    const { result } = renderHook(() => useBudgetLedger("plan-1"));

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
    expect(mutations.remove).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish();
      await first;
    });

    expect(result.current.isBusy).toBe(false);
    expect(cache.invalidate).toHaveBeenCalledWith({ planId: "plan-1" });
  });
});

describe("removeEntry", () => {
  it("removes the entry from cache on success", async () => {
    const { result } = renderHook(() => useBudgetLedger("plan-1"));

    await act(async () => {
      expect(await result.current.removeEntry("e1")).toBe(true);
    });

    expect(mutations.remove).toHaveBeenCalledWith({ entryId: "e1" });
    expect(queryState.cacheData).toEqual({ budget: 0, entries: [] });
  });

  it("restores the cached entry when deletion fails", async () => {
    mutations.remove.mockRejectedValue(new Error("network"));
    const { result } = renderHook(() => useBudgetLedger("plan-1"));

    await act(async () => {
      expect(await result.current.removeEntry("e1")).toBe(false);
    });

    expect(queryState.cacheData).toEqual({ budget: 0, entries: [entry] });
  });
});
