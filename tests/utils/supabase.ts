import type { SupabaseClient } from "@supabase/supabase-js";
import type { Mock } from "vitest";
import { vi } from "vitest";
import type { Database } from "@/supabase/types";

export interface QueryChain<T> {
  select: Mock<(...args: unknown[]) => QueryChain<T>>;
  insert: Mock<(...args: unknown[]) => QueryChain<T>>;
  update: Mock<(...args: unknown[]) => QueryChain<T>>;
  delete: Mock<() => QueryChain<T>>;
  eq: Mock<(...args: unknown[]) => QueryChain<T>>;
  gt: Mock<(...args: unknown[]) => QueryChain<T>>;
  order: Mock<(...args: unknown[]) => QueryChain<T>>;
  single: Mock<() => Promise<{ data: T | null; error: Error | null }>>;
  maybeSingle: Mock<() => Promise<{ data: T | null; error: Error | null }>>;
  /** Thenable support - allows `await supabase.from('table').select()` without terminal method */
  then: <TResult>(
    onfulfilled?: (value: { data: T | null; error: Error | null }) => TResult
  ) => Promise<TResult>;
}

export function createQueryChain<T>(data: T | null, error: Error | null = null): QueryChain<T> {
  const result = { data, error };

  const chain: QueryChain<T> = {
    select: vi.fn(() => chain),
    insert: vi.fn(() => chain),
    update: vi.fn(() => chain),
    delete: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    gt: vi.fn(() => chain),
    order: vi.fn(() => chain),
    single: vi.fn(() => Promise.resolve(result)),
    maybeSingle: vi.fn(() => Promise.resolve(result)),
    // biome-ignore lint/suspicious/noThenProperty: QueryBuilder needs to be thenable to match Supabase API
    then: (onfulfilled) => Promise.resolve(result).then(onfulfilled),
  };

  return chain;
}

export interface MockSupabaseClientOptions {
  fromData?: Record<string, unknown>;
}

export function createMockSupabaseClient(options: MockSupabaseClientOptions = {}): SupabaseClient<Database> {
  const { fromData = {} } = options;

  const from = vi.fn((table: string) => {
    const data = fromData[table] ?? null;
    return createQueryChain(data);
  });

  return {
    from,
    rpc: vi.fn(() => Promise.resolve({ data: null, error: null })),
  } as unknown as SupabaseClient<Database>;
}

export function buildTableMock<T>(table: string, result: { data: T | null; error: Error | null }) {
  const chain = createQueryChain(result.data, result.error);
  const from = vi.fn((tableName: string) => {
    if (tableName === table) return chain;
    return createQueryChain(null, new Error(`Unexpected table: ${tableName}`));
  });

  const supabase = {
    from,
    rpc: vi.fn(() => Promise.resolve({ data: null, error: null })),
  } as unknown as SupabaseClient<Database>;

  return { supabase, from, chain };
}

export function buildRpcMock<T>(rpcName: string, result: { data: T | null; error: Error | null }) {
  const rpc = vi.fn((fn: string, _params?: unknown) => {
    if (fn === rpcName) {
      return Promise.resolve(result);
    }
    return Promise.resolve({ data: null, error: new Error(`Unexpected RPC: ${fn}`) });
  });

  const supabase = {
    from: vi.fn(() => createQueryChain(null)),
    rpc,
  } as unknown as SupabaseClient<Database>;

  return { supabase, rpc };
}

function createSupabaseError(message: string, code?: string): Error & { code?: string } {
  const error = new Error(message) as Error & { code?: string };
  if (code) error.code = code;
  return error;
}

export const SUPABASE_ERRORS = {
  NOT_FOUND: createSupabaseError("Row not found", "PGRST116"),
  CONFLICT: createSupabaseError("Duplicate key", "23505"),
  NETWORK: createSupabaseError("Network error", "NETWORK_ERROR"),
} as const;
