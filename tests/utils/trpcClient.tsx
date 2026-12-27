import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTRPCClient, TRPCClientError, type TRPCLink } from "@trpc/client";
import { observable } from "@trpc/server/observable";
import type { ComponentProps, ReactNode } from "react";

import { TRPCProvider } from "@/trpc/client";
import { createQueryClient } from "@/trpc/query-client";
import type { AppRouter } from "@/trpc/server/routers/_app";

/** Answers by procedure path, such as "viewer.plan.update". A handler that throws fails the call. */
// biome-ignore lint/suspicious/noExplicitAny: each caller types the inputs it reads.
export type TRPCHandlers = Record<string, (input: any) => unknown>;

type TRPCClient = ComponentProps<typeof TRPCProvider>["trpcClient"];

/** Turns a plain { data: { code } } rejection into a server error response. */
function toClientError(error: unknown) {
  if (error instanceof Error) return TRPCClientError.from(error);
  const { message = "Error", data } = (error ?? {}) as { message?: string; data?: unknown };
  return TRPCClientError.from({ error: { code: -32600, message, data } } as never);
}

/** A client that never reaches the API. A call without a handler fails. */
export function createFakeTRPCClient(getHandlers: () => TRPCHandlers): TRPCClient {
  const link: TRPCLink<AppRouter> =
    () =>
    ({ op }) =>
      observable((observer) => {
        Promise.resolve()
          .then(() => {
            const handler = getHandlers()[op.path];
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
  return createTRPCClient<AppRouter>({ links: [link] });
}

export function createFakeQueryClient() {
  const client = createQueryClient();
  const { queries, ...others } = client.getDefaultOptions();
  client.setDefaultOptions({ ...others, queries: { ...queries, retry: false } });
  return client;
}

export function FakeTRPCProvider({
  trpcClient,
  queryClient,
  children,
}: {
  trpcClient: TRPCClient;
  queryClient: QueryClient;
  children: ReactNode;
}) {
  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  );
}
