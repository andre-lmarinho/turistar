import type { SupabaseClient } from "@supabase/supabase-js";
import type { Mock } from "vitest";
import { vi } from "vitest";
import type { Database } from "@/supabase/types";

interface QueryChain<T> {
  select: Mock<(...args: unknown[]) => QueryChain<T>>;
  update: Mock<(...args: unknown[]) => QueryChain<T>>;
  eq: Mock<(...args: unknown[]) => QueryChain<T>>;
  gt: Mock<(...args: unknown[]) => QueryChain<T>>;
  order: Mock<(...args: unknown[]) => QueryChain<T>>;
  single: Mock<() => Promise<{ data: T | null; error: Error | null }>>;
  maybeSingle: Mock<() => Promise<{ data: T | null; error: Error | null }>>;
  then: <TResult>(
    onfulfilled?: (value: { data: T | null; error: Error | null }) => TResult
  ) => Promise<TResult>;
}

export function createQueryChain<T>(data: T | null, error: Error | null = null): QueryChain<T> {
  const result = { data, error };

  const chain: QueryChain<T> = {
    select: vi.fn(() => chain),
    update: vi.fn(() => chain),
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

/** Finds no rows, until a test gives `from` or `rpc` another answer. */
export function createMockSupabaseClient(): SupabaseClient<Database> {
  return {
    from: vi.fn(() => createQueryChain(null)),
    rpc: vi.fn(() => createQueryChain(null)),
  } as unknown as SupabaseClient<Database>;
}

export function buildTableMock<T>(table: string, result: { data: T | null; error: Error | null }) {
  const chain = createQueryChain(result.data, result.error);
  const from = (tableName: string) =>
    tableName === table ? chain : createQueryChain(null, new Error(`Unexpected table: ${tableName}`));

  return { supabase: { from } as unknown as SupabaseClient<Database>, chain };
}

export function buildRpcMock<T>(rpcName: string, result: { data: T | null; error: Error | null }) {
  const rpc = async (fn: string) =>
    fn === rpcName ? result : { data: null, error: new Error(`Unexpected RPC: ${fn}`) };

  return { supabase: { rpc } as unknown as SupabaseClient<Database> };
}

function createSupabaseError(message: string, code?: string): Error & { code?: string } {
  const error = new Error(message) as Error & { code?: string };
  if (code) error.code = code;
  return error;
}

export const SUPABASE_ERRORS = {
  CONFLICT: createSupabaseError("Duplicate key", "23505"),
  NETWORK: createSupabaseError("Network error", "NETWORK_ERROR"),
} as const;
