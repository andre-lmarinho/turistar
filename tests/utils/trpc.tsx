import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTRPCClient, TRPCClientError, type TRPCLink } from "@trpc/client";
import { observable } from "@trpc/server/observable";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

import messages from "@/i18n/locales/en.json";

import { TRPCProvider } from "@/trpc/client";
import type { AppRouter } from "@/trpc/server/routers/_app";

// Keyed by procedure path, such as "viewer.plan.update". A call without a handler fails.
// biome-ignore lint/suspicious/noExplicitAny: each test types the inputs it reads.
export type TRPCHandlers = Record<string, (input: any) => unknown>;

let handlers: TRPCHandlers = {};

export function mockTRPC(next: TRPCHandlers) {
  handlers = next;
}

export function resetTRPCMocks() {
  handlers = {};
}

// A plain { data: { code } } rejection becomes a server error response, so `error.data.code` reads it.
function toClientError(error: unknown) {
  if (error instanceof Error) return TRPCClientError.from(error);
  const { message = "Error", data } = (error ?? {}) as { message?: string; data?: unknown };
  return TRPCClientError.from({ error: { code: -32600, message, data } } as never);
}

const link: TRPCLink<AppRouter> =
  () =>
  ({ op }) =>
    observable((observer) => {
      Promise.resolve()
        .then(() => {
          const handler = handlers[op.path];
          if (!handler) throw new Error(`No tRPC handler for ${op.path}`);
          return handler(op.input);
        })
        .then(
          (data) => {
            observer.next({ result: { type: "data", data } });
            observer.complete();
          },
          (error: unknown) => observer.error(toClientError(error))
        );
    });

const trpcClient = createTRPCClient<AppRouter>({ links: [link] });

export function TRPCTestProvider({
  children,
  queryClient,
}: {
  children: ReactNode;
  queryClient: QueryClient;
}) {
  return (
    <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
      {children}
    </TRPCProvider>
  );
}

// For tests that read or seed the query cache themselves. `trpc` builds the query keys.
export function createTRPCWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const trpc = createTRPCOptionsProxy<AppRouter>({ client: trpcClient, queryClient });
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <QueryClientProvider client={queryClient}>
          <TRPCTestProvider queryClient={queryClient}>{children}</TRPCTestProvider>
        </QueryClientProvider>
      </NextIntlClientProvider>
    );
  }
  return { wrapper, queryClient, trpc };
}
